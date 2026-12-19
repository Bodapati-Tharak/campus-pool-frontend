"""
Campus Pool User-Context Integration Interface.

Architectural contract:
- Production integration (Swiggy app):
    Campus Pool runs as a feature inside the already-authenticated Swiggy app.
    Swiggy owns authentication and passes the authorized customer context
    through an approved `HostIdentityProvider` implementation.
    This prototype does NOT have access to Swiggy's private internal APIs or
    authentication infrastructure, and does NOT fabricate such an integration.

- Hackathon demonstration mode (active default):
    Runs independently without login, registration, email, password, phone, or
    name prompts. Each browser automatically generates an anonymous internal
    session reference (`X-Session-ID`) purely to separate carts, bills, and
    orders across concurrent browser sessions.
"""

from dataclasses import dataclass
import re
from typing import Literal, Optional, Protocol

from fastapi import Depends, Header, HTTPException, Request, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db

SESSION_ID_PATTERN = re.compile(r"^[A-Za-z0-9_-]{8,64}$")

ContextSource = Literal["hackathon_demo_session", "swiggy_host_context"]


@dataclass(frozen=True)
class UserContext:
    """Identity context received by Campus Pool regardless of host mode."""

    participant_ref: str
    source: ContextSource
    is_host_authenticated: bool
    display_label: Optional[str] = None
    campus_id: Optional[int] = None
    hostel_id: Optional[int] = None


class HostIdentityProvider(Protocol):
    """
    Approved integration contract for resolving the active Campus Pool user.

    In production inside Swiggy, implement this protocol using Swiggy's
    internal authorized session/identity bridge.
    """

    def resolve_user_context(
        self,
        request: Request,
        x_session_id: Optional[str],
        x_guest_id: Optional[str],
        x_guest_name: Optional[str],
    ) -> Optional[UserContext]:
        ...


class HackathonDemoSessionProvider:
    """
    Standalone hackathon prototype provider.

    Uses anonymous browser session references generated automatically on the
    client side. No user account creation, login, or personal info is required.
    """

    def resolve_user_context(
        self,
        request: Request,
        x_session_id: Optional[str],
        x_guest_id: Optional[str],
        x_guest_name: Optional[str],
    ) -> Optional[UserContext]:
        session_id = (
            x_session_id
            or x_guest_id
            or request.query_params.get("session_id")
            or request.query_params.get("guest_id")
        )
        if not session_id:
            return None

        clean_id = session_id.strip()
        if not SESSION_ID_PATTERN.fullmatch(clean_id):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid session reference format. Expected 8-64 alphanumeric, '-' or '_' characters.",
            )

        clean_label = (x_guest_name or "").strip()[:80] or None
        return UserContext(
            participant_ref=clean_id,
            source="hackathon_demo_session",
            is_host_authenticated=False,
            display_label=clean_label,
        )


class SwiggyHostContextStubProvider:
    """
    Placeholder adapter for future production integration inside Swiggy.

    Intentionally NOT implemented because Swiggy's internal authentication APIs
    and session contracts are private and unavailable to this prototype.
    """

    def resolve_user_context(
        self,
        request: Request,
        x_session_id: Optional[str],
        x_guest_id: Optional[str],
        x_guest_name: Optional[str],
    ) -> Optional[UserContext]:
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail=(
                "Production Swiggy host identity adapter is not configured in this prototype. "
                "Set INTEGRATION_MODE=hackathon_demo to run standalone without authentication."
            ),
        )


def get_identity_provider() -> HostIdentityProvider:
    if settings.INTEGRATION_MODE == "swiggy_host":
        return SwiggyHostContextStubProvider()
    return HackathonDemoSessionProvider()


def get_integration_metadata() -> dict:
    return {
        "integration_mode": settings.INTEGRATION_MODE,
        "auth_required": False,
        "is_host_authenticated": False,
        "connected_to_swiggy_internal_apis": False,
        "production_contract": "HostIdentityProvider -> UserContext",
        "description": (
            "Hackathon demo mode uses automatic anonymous browser session references "
            "(X-Session-ID) to keep concurrent carts and orders isolated. In production, "
            "Campus Pool consumes Swiggy's existing authenticated customer context via an "
            "approved HostIdentityProvider adapter."
        ),
    }


def resolve_or_create_participant(
    db: Session,
    session_id: str,
    display_name: Optional[str] = None,
):
    """
    Resolve or automatically initialize an anonymous participant record.
    Internal technical reference only — not a user account, login, or profile.
    """
    from app.models.entities import Campus, Hostel, Notification, Student

    clean_id = (session_id or "").strip()
    if not SESSION_ID_PATTERN.fullmatch(clean_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid session reference format. Expected 8-64 alphanumeric, '-' or '_' characters.",
        )

    existing = db.query(Student).filter(Student.guest_id == clean_id).first()
    if existing:
        return existing

    campus = db.query(Campus).order_by(Campus.id).first()
    if not campus:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Campus configuration is not initialized.",
        )

    hostel = (
        db.query(Hostel)
        .filter(Hostel.campus_id == campus.id)
        .order_by(Hostel.id)
        .first()
    )

    session_count = db.query(Student).filter(Student.guest_id.isnot(None)).count()
    seq = session_count + 1
    clean_name = (display_name or "").strip()[:80]
    participant_name = clean_name if len(clean_name) >= 2 else f"Participant {seq:02d}"
    handle = re.sub(r"[^a-z0-9]", "", clean_id.lower())[:16] or f"s{seq}"

    participant = Student(
        guest_id=clean_id,
        full_name=participant_name,
        email=f"session.{handle}.{seq}@campuspool.local",
        phone="0000000000",
        password_hash="!no-auth-anonymous-session",
        role="student",
        campus_id=campus.id,
        hostel_id=hostel.id if hostel else None,
        room_number=None,
        upi_id=f"participant{seq:02d}@okaxis",
    )
    db.add(participant)
    try:
        db.flush()
        db.add(
            Notification(
                student_id=participant.id,
                title=f"Welcome to Campus Pool ({participant_name})",
                message="Browse restaurants, join or create a pool, and split delivery charges instantly.",
                type="system",
            )
        )
        db.commit()
        db.refresh(participant)
        return participant
    except IntegrityError:
        db.rollback()
        existing = db.query(Student).filter(Student.guest_id == clean_id).first()
        if existing:
            return existing
        raise


def get_current_student(
    request: Request,
    x_session_id: Optional[str] = Header(default=None, alias="X-Session-ID"),
    x_guest_id: Optional[str] = Header(default=None, alias="X-Guest-ID"),
    x_guest_name: Optional[str] = Header(default=None, alias="X-Guest-Name"),
    db: Session = Depends(get_db),
):
    provider = get_identity_provider()
    ctx = provider.resolve_user_context(request, x_session_id, x_guest_id, x_guest_name)
    if ctx:
        return resolve_or_create_participant(db, ctx.participant_ref, ctx.display_label)

    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Anonymous session reference header (X-Session-ID) is required.",
    )


def get_optional_student(
    request: Request,
    x_session_id: Optional[str] = Header(default=None, alias="X-Session-ID"),
    x_guest_id: Optional[str] = Header(default=None, alias="X-Guest-ID"),
    x_guest_name: Optional[str] = Header(default=None, alias="X-Guest-Name"),
    db: Session = Depends(get_db),
):
    provider = get_identity_provider()
    ctx = provider.resolve_user_context(request, x_session_id, x_guest_id, x_guest_name)
    if ctx:
        return resolve_or_create_participant(db, ctx.participant_ref, ctx.display_label)
    return None
