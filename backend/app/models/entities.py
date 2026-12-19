from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.core.database import Base, utcnow


class University(Base):
    __tablename__ = "universities"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(180), nullable=False, unique=True)
    short_code = Column(String(30), nullable=False, unique=True)
    city = Column(String(100), nullable=False)
    state = Column(String(100), nullable=False, default="Tamil Nadu")
    location = Column(String(255), nullable=False)
    description = Column(Text, nullable=False, default="")
    is_demo = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, default=utcnow, nullable=False)

    campuses = relationship("Campus", back_populates="university", cascade="all, delete-orphan")


class Campus(Base):
    __tablename__ = "campuses"

    id = Column(Integer, primary_key=True, index=True)
    university_id = Column(Integer, ForeignKey("universities.id", ondelete="CASCADE"), nullable=True, index=True)
    name = Column(String(150), nullable=False, unique=True)
    short_code = Column(String(20), nullable=False, unique=True)
    city = Column(String(100), nullable=False)
    address = Column(String(255), nullable=False)
    pickup_point_name = Column(String(150), nullable=False)
    pickup_point_lat = Column(Float, nullable=False, default=12.9916)
    pickup_point_lng = Column(Float, nullable=False, default=80.2336)
    pickup_instructions = Column(Text, nullable=False)
    is_demo = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, default=utcnow, nullable=False)

    university = relationship("University", back_populates="campuses")
    hostels = relationship("Hostel", back_populates="campus", cascade="all, delete-orphan")
    students = relationship("Student", back_populates="campus")
    pools = relationship("Pool", back_populates="campus")


class Hostel(Base):
    __tablename__ = "hostels"

    id = Column(Integer, primary_key=True, index=True)
    campus_id = Column(Integer, ForeignKey("campuses.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(120), nullable=False)
    block_code = Column(String(30), nullable=False)
    distance_to_gate_meters = Column(Integer, nullable=False, default=250)
    created_at = Column(DateTime, default=utcnow, nullable=False)

    campus = relationship("Campus", back_populates="hostels")
    students = relationship("Student", back_populates="hostel")

    __table_args__ = (
        UniqueConstraint("campus_id", "name", name="uq_campus_hostel_name"),
    )


class Student(Base):
    __tablename__ = "students"

    id = Column(Integer, primary_key=True, index=True)
    guest_id = Column(String(64), nullable=True, unique=True, index=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(160), nullable=False, unique=True, index=True)
    phone = Column(String(20), nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False, default="student")  # student | admin
    campus_id = Column(Integer, ForeignKey("campuses.id"), nullable=False, index=True)
    hostel_id = Column(Integer, ForeignKey("hostels.id"), nullable=True, index=True)
    room_number = Column(String(30), nullable=True)
    upi_id = Column(String(100), nullable=True)
    created_at = Column(DateTime, default=utcnow, nullable=False)

    campus = relationship("Campus", back_populates="students")
    hostel = relationship("Hostel", back_populates="students")
    created_pools = relationship("Pool", back_populates="creator")
    pool_memberships = relationship("PoolMember", back_populates="student")
    orders = relationship("Order", back_populates="student")
    payments = relationship("Payment", back_populates="student")
    pickup_otps = relationship("PickupOTP", back_populates="student")
    notifications = relationship("Notification", back_populates="student", cascade="all, delete-orphan")


class Restaurant(Base):
    __tablename__ = "restaurants"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False, unique=True)
    slug = Column(String(160), nullable=False, unique=True, index=True)
    cuisine_type = Column(String(120), nullable=False)
    description = Column(Text, nullable=False)
    image_url = Column(String(500), nullable=False)
    rating = Column(Float, nullable=False, default=4.3)
    prep_time_mins = Column(Integer, nullable=False, default=22)
    delivery_fee_solo = Column(Float, nullable=False, default=40.0)
    platform_fee = Column(Float, nullable=False, default=5.0)
    min_order_value = Column(Float, nullable=False, default=99.0)
    campus_distance_km = Column(Float, nullable=False, default=2.1)
    is_veg_only = Column(Boolean, nullable=False, default=False)
    is_active = Column(Boolean, nullable=False, default=True)
    compatible_tags = Column(JSON, nullable=False, default=list)
    created_at = Column(DateTime, default=utcnow, nullable=False)

    menu_items = relationship("MenuItem", back_populates="restaurant", cascade="all, delete-orphan")
    pools = relationship("Pool", back_populates="restaurant")


class MenuItem(Base):
    __tablename__ = "menu_items"

    id = Column(Integer, primary_key=True, index=True)
    restaurant_id = Column(Integer, ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(150), nullable=False)
    description = Column(Text, nullable=False)
    category = Column(String(80), nullable=False, index=True)
    price = Column(Float, nullable=False)
    is_veg = Column(Boolean, nullable=False, default=True)
    is_bestseller = Column(Boolean, nullable=False, default=False)
    image_url = Column(String(500), nullable=False)
    prep_time_mins = Column(Integer, nullable=False, default=15)
    is_available = Column(Boolean, nullable=False, default=True)

    restaurant = relationship("Restaurant", back_populates="menu_items")


class Pool(Base):
    __tablename__ = "pools"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(20), nullable=False, unique=True, index=True)
    title = Column(String(180), nullable=False)
    creator_id = Column(Integer, ForeignKey("students.id"), nullable=False)
    campus_id = Column(Integer, ForeignKey("campuses.id"), nullable=False, index=True)
    hostel_id = Column(Integer, ForeignKey("hostels.id"), nullable=True, index=True)
    restaurant_id = Column(Integer, ForeignKey("restaurants.id"), nullable=False, index=True)
    pickup_point = Column(String(200), nullable=False)
    min_participants = Column(Integer, nullable=False, default=3)
    max_capacity = Column(Integer, nullable=False, default=5)
    status = Column(String(30), nullable=False, default="open", index=True)  # open | locked | ordered | completed | cancelled
    closes_at = Column(DateTime, nullable=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)
    closed_at = Column(DateTime, nullable=True)

    creator = relationship("Student", back_populates="created_pools")
    campus = relationship("Campus", back_populates="pools")
    hostel = relationship("Hostel")
    restaurant = relationship("Restaurant", back_populates="pools")
    members = relationship("PoolMember", back_populates="pool", cascade="all, delete-orphan")
    orders = relationship("Order", back_populates="pool", cascade="all, delete-orphan")
    delivery = relationship("Delivery", back_populates="pool", uselist=False, cascade="all, delete-orphan")
    pickup_otps = relationship("PickupOTP", back_populates="pool", cascade="all, delete-orphan")


class PoolMember(Base):
    __tablename__ = "pool_members"

    id = Column(Integer, primary_key=True, index=True)
    pool_id = Column(Integer, ForeignKey("pools.id", ondelete="CASCADE"), nullable=False, index=True)
    student_id = Column(Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    status = Column(String(20), nullable=False, default="joined")  # joined | paid | left | cancelled
    joined_at = Column(DateTime, default=utcnow, nullable=False)
    left_at = Column(DateTime, nullable=True)

    pool = relationship("Pool", back_populates="members")
    student = relationship("Student", back_populates="pool_memberships")

    __table_args__ = (
        UniqueConstraint("pool_id", "student_id", name="uq_pool_student"),
    )


class Order(Base):
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)
    pool_id = Column(Integer, ForeignKey("pools.id", ondelete="SET NULL"), nullable=True, index=True)
    campus_id = Column(Integer, ForeignKey("campuses.id"), nullable=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    restaurant_id = Column(Integer, ForeignKey("restaurants.id"), nullable=False)
    order_source = Column(String(20), nullable=False, default="pool")  # pool | solo
    food_subtotal = Column(Float, nullable=False, default=0.0)
    solo_delivery_fee = Column(Float, nullable=False, default=40.0)
    shared_delivery_fee = Column(Float, nullable=False, default=40.0)
    platform_fee = Column(Float, nullable=False, default=5.0)
    solo_total = Column(Float, nullable=False, default=0.0)
    pool_total = Column(Float, nullable=False, default=0.0)
    savings_amount = Column(Float, nullable=False, default=0.0)
    status = Column(String(20), nullable=False, default="cart", index=True)  # cart | placed | paid | cancelled
    placed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=utcnow, nullable=False)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    pool = relationship("Pool", back_populates="orders")
    campus = relationship("Campus")
    student = relationship("Student", back_populates="orders")
    restaurant = relationship("Restaurant")
    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")
    payment = relationship("Payment", back_populates="order", uselist=False, cascade="all, delete-orphan")
    pickup_otp = relationship("PickupOTP", back_populates="order", uselist=False, cascade="all, delete-orphan")
    suggestions = relationship("PoolSuggestion", back_populates="order", cascade="all, delete-orphan")

    __table_args__ = (
        UniqueConstraint("pool_id", "student_id", name="uq_order_pool_student"),
    )


class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    menu_item_id = Column(Integer, ForeignKey("menu_items.id"), nullable=False)
    item_name_snapshot = Column(String(150), nullable=False)
    unit_price_snapshot = Column(Float, nullable=False)
    quantity = Column(Integer, nullable=False, default=1)
    special_instructions = Column(String(255), nullable=True)

    order = relationship("Order", back_populates="items")
    menu_item = relationship("MenuItem")


class Payment(Base):
    __tablename__ = "payments"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, unique=True)
    student_id = Column(Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    pool_id = Column(Integer, ForeignKey("pools.id", ondelete="SET NULL"), nullable=True, index=True)
    amount = Column(Float, nullable=False)
    upi_id = Column(String(120), nullable=False)
    transaction_ref = Column(String(64), nullable=False, unique=True, index=True)
    status = Column(String(20), nullable=False, default="success")  # pending | success | failed | refunded
    is_simulated = Column(Boolean, nullable=False, default=True)
    paid_at = Column(DateTime, default=utcnow, nullable=False)

    order = relationship("Order", back_populates="payment")
    student = relationship("Student", back_populates="payments")
    pool = relationship("Pool")


class Delivery(Base):
    __tablename__ = "deliveries"

    id = Column(Integer, primary_key=True, index=True)
    pool_id = Column(Integer, ForeignKey("pools.id", ondelete="CASCADE"), nullable=False, unique=True)
    current_stage = Column(Integer, nullable=False, default=1)  # 1..7
    stage_code = Column(String(60), nullable=False, default="pool_formed")
    stage_label = Column(String(120), nullable=False, default="Pool Formed")
    rider_name = Column(String(100), nullable=True)
    rider_phone = Column(String(25), nullable=True)
    pickup_point = Column(String(200), nullable=False)
    eta_minutes = Column(Integer, nullable=False, default=35)
    stage_history = Column(JSON, nullable=False, default=list)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    pool = relationship("Pool", back_populates="delivery")


class PickupOTP(Base):
    __tablename__ = "pickup_otps"

    id = Column(Integer, primary_key=True, index=True)
    pool_id = Column(Integer, ForeignKey("pools.id", ondelete="SET NULL"), nullable=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, unique=True)
    student_id = Column(Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    otp_code = Column(String(6), nullable=False)
    is_verified = Column(Boolean, nullable=False, default=False)
    verified_at = Column(DateTime, nullable=True)
    collected_at = Column(DateTime, nullable=True)
    verification_attempts = Column(Integer, nullable=False, default=0)
    max_attempts = Column(Integer, nullable=False, default=5)
    expires_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=utcnow, nullable=False)

    pool = relationship("Pool", back_populates="pickup_otps")
    order = relationship("Order", back_populates="pickup_otp")
    student = relationship("Student", back_populates="pickup_otps")


class PoolSuggestion(Base):
    """
    Workflow A: Automatic post-order pool suggestion.
    Persisted so declined suggestions are never repeated and accepted suggestions
    link the student's EXISTING order to a compatible pool without duplication.
    """

    __tablename__ = "pool_suggestions"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    student_id = Column(Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    university_id = Column(Integer, ForeignKey("universities.id"), nullable=True, index=True)
    campus_id = Column(Integer, ForeignKey("campuses.id"), nullable=False, index=True)
    restaurant_id = Column(Integer, ForeignKey("restaurants.id"), nullable=False, index=True)
    target_pool_id = Column(Integer, ForeignKey("pools.id", ondelete="SET NULL"), nullable=True, index=True)
    compatible_order_ids = Column(JSON, nullable=False, default=list)
    compatible_count = Column(Integer, nullable=False, default=1)
    solo_delivery_fee = Column(Float, nullable=False, default=40.0)
    estimated_shared_fee = Column(Float, nullable=False, default=20.0)
    estimated_savings = Column(Float, nullable=False, default=20.0)
    expires_at = Column(DateTime, nullable=False)
    status = Column(String(20), nullable=False, default="pending", index=True)  # pending | accepted | declined | expired
    created_at = Column(DateTime, default=utcnow, nullable=False)
    responded_at = Column(DateTime, nullable=True)

    order = relationship("Order", back_populates="suggestions")
    student = relationship("Student")
    campus = relationship("Campus")
    restaurant = relationship("Restaurant")
    target_pool = relationship("Pool")


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(150), nullable=False)
    message = Column(Text, nullable=False)
    type = Column(String(30), nullable=False, default="pool")  # pool | payment | delivery | otp | system
    is_read = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)

    student = relationship("Student", back_populates="notifications")
