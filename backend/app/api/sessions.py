from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.live_ws import live_manager
from app.core.user_context import (
    get_current_student,
    get_identity_provider,
    get_integration_metadata,
    get_optional_student,
    resolve_or_create_participant,
)
from app.models.entities import Campus, Hostel, Notification, Pool, PoolMember, Student, University
from app.schemas.all_schemas import (
    CampusOut,
    HostelOut,
    NotificationOut,
    SessionInitRequest,
    StudentOut,
    StudentUpdate,
    UniversityOut,
)

router = APIRouter(tags=["Campuses, User Context & Anonymous Sessions"])


def serialize_student(student: Student) -> StudentOut:
    campus = student.campus
    uni = campus.university if campus else None
    return StudentOut(
        id=student.id,
        session_id=student.guest_id,
        guest_id=student.guest_id,
        full_name=student.full_name,
        role=student.role,
        university_id=uni.id if uni else None,
        university_name=uni.name if uni else None,
        campus_id=student.campus_id,
        hostel_id=student.hostel_id,
        room_number=student.room_number,
        upi_id=student.upi_id,
        campus_name=campus.name if campus else None,
        hostel_name=student.hostel.name if student.hostel else None,
        created_at=student.created_at,
    )


def _serialize_campus(db: Session, campus: Campus) -> CampusOut:
    active_pools = (
        db.query(Pool)
        .filter(Pool.campus_id == campus.id, Pool.status.in_(("open", "locked", "ordered")))
        .all()
    )
    participant_ids: set[int] = set()
    for p in active_pools:
        for m in p.members:
            if m.status in ("joined", "paid"):
                participant_ids.add(m.student_id)
    return CampusOut(
        id=campus.id,
        university_id=campus.university_id,
        university_name=campus.university.name if campus.university else None,
        name=campus.name,
        short_code=campus.short_code,
        city=campus.city,
        address=campus.address,
        pickup_point_name=campus.pickup_point_name,
        pickup_point_lat=campus.pickup_point_lat,
        pickup_point_lng=campus.pickup_point_lng,
        pickup_instructions=campus.pickup_instructions,
        is_demo=campus.is_demo,
        active_pools_count=sum(1 for p in active_pools if p.status == "open"),
        participating_students_count=len(participant_ids),
        hostels=[HostelOut.model_validate(h) for h in campus.hostels],
    )


def _serialize_university(db: Session, uni: University) -> UniversityOut:
    campuses_out = [_serialize_campus(db, c) for c in uni.campuses]
    return UniversityOut(
        id=uni.id,
        name=uni.name,
        short_code=uni.short_code,
        city=uni.city,
        state=uni.state,
        location=uni.location,
        description=uni.description,
        is_demo=uni.is_demo,
        active_pools_count=sum(c.active_pools_count for c in campuses_out),
        participating_students_count=sum(c.participating_students_count for c in campuses_out),
        campuses=campuses_out,
    )


@router.get("/integration/context")
def get_host_integration_context():
    """
    Exposes the current Campus Pool user-context mode.
    In hackathon demo mode, authentication is disabled and anonymous session
    references are created automatically. No private Swiggy APIs are mocked.
    """
    return get_integration_metadata()


@router.get("/universities", response_model=list[UniversityOut])
def list_universities(db: Session = Depends(get_db)):
    unis = db.query(University).order_by(University.id).all()
    return [_serialize_university(db, u) for u in unis]


@router.get("/universities/{university_id}", response_model=UniversityOut)
def get_university_detail(university_id: int, db: Session = Depends(get_db)):
    uni = db.query(University).filter(University.id == university_id).first()
    if not uni:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="University not found.")
    return _serialize_university(db, uni)


@router.get("/campuses", response_model=list[CampusOut])
def list_campuses(db: Session = Depends(get_db)):
    campuses = db.query(Campus).order_by(Campus.id).all()
    return [_serialize_campus(db, c) for c in campuses]


@router.post("/session/init", response_model=StudentOut)
@router.post("/guests/session", response_model=StudentOut)
def init_anonymous_session(
    request: Request,
    payload: Optional[SessionInitRequest] = None,
    x_session_id: Optional[str] = Header(default=None, alias="X-Session-ID"),
    x_guest_id: Optional[str] = Header(default=None, alias="X-Guest-ID"),
    db: Session = Depends(get_db),
):
    provider = get_identity_provider()
    display_name = payload.display_name if payload else None
    ctx = provider.resolve_user_context(request, x_session_id, x_guest_id, display_name)
    if not ctx:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Missing X-Session-ID header.",
        )

    participant = resolve_or_create_participant(db, ctx.participant_ref, ctx.display_label)
    if display_name and display_name.strip() and participant.full_name != display_name.strip():
        participant.full_name = display_name.strip()
        db.commit()
        db.refresh(participant)
        live_manager.broadcast_summary(db, "participant_updated")
    return serialize_student(participant)


@router.get("/session/me", response_model=StudentOut)
@router.get("/guests/me", response_model=StudentOut)
@router.get("/students/me", response_model=StudentOut)
def get_my_preferences(current_student: Student = Depends(get_current_student)):
    return serialize_student(current_student)


@router.put("/session/me", response_model=StudentOut)
@router.put("/students/me", response_model=StudentOut)
def update_my_preferences(
    payload: StudentUpdate,
    current_student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    if payload.campus_id is not None:
        campus = db.query(Campus).filter(Campus.id == payload.campus_id).first()
        if not campus:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campus not found.")
        current_student.campus_id = campus.id
        if payload.hostel_id is None:
            first_hostel = db.query(Hostel).filter(Hostel.campus_id == campus.id).order_by(Hostel.id).first()
            current_student.hostel_id = first_hostel.id if first_hostel else None

    target_campus_id = current_student.campus_id
    if payload.hostel_id is not None:
        hostel = db.query(Hostel).filter(
            Hostel.id == payload.hostel_id,
            Hostel.campus_id == target_campus_id,
        ).first()
        if not hostel:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Hostel does not belong to your campus.",
            )
        current_student.hostel_id = hostel.id

    if payload.full_name is not None:
        current_student.full_name = payload.full_name.strip()
    if payload.room_number is not None:
        current_student.room_number = payload.room_number.strip() or None
    if payload.upi_id is not None:
        current_student.upi_id = payload.upi_id.strip() or None

    db.commit()
    db.refresh(current_student)
    live_manager.broadcast_summary(db, "preferences_updated")
    return serialize_student(current_student)


@router.get("/notifications", response_model=list[NotificationOut])
@router.get("/students/me/notifications", response_model=list[NotificationOut])
def get_my_notifications(
    current_student: Optional[Student] = Depends(get_optional_student),
    db: Session = Depends(get_db),
):
    if not current_student:
        return []
    return (
        db.query(Notification)
        .filter(Notification.student_id == current_student.id)
        .order_by(Notification.created_at.desc())
        .limit(50)
        .all()
    )


@router.post("/notifications/{notification_id}/read", response_model=NotificationOut)
@router.post("/students/me/notifications/{notification_id}/read", response_model=NotificationOut)
def mark_notification_read(
    notification_id: int,
    current_student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    notif = (
        db.query(Notification)
        .filter(Notification.id == notification_id, Notification.student_id == current_student.id)
        .first()
    )
    if not notif:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    notif.is_read = True
    db.commit()
    db.refresh(notif)
    return notif


@router.post("/notifications/read-all")
def mark_all_notifications_read(
    current_student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    db.query(Notification).filter(
        Notification.student_id == current_student.id,
        Notification.is_read == False,
    ).update({"is_read": True})
    db.commit()
    return {"message": "All notifications marked as read."}
