from datetime import datetime
from typing import Any, Optional
from pydantic import BaseModel, Field


# --- Campus & Hostel ---
class HostelOut(BaseModel):
    id: int
    campus_id: int
    name: str
    block_code: str
    distance_to_gate_meters: int

    model_config = {"from_attributes": True}


class CampusOut(BaseModel):
    id: int
    university_id: Optional[int] = None
    university_name: Optional[str] = None
    name: str
    short_code: str
    city: str
    address: str
    pickup_point_name: str
    pickup_point_lat: float
    pickup_point_lng: float
    pickup_instructions: str
    is_demo: bool = True
    active_pools_count: int = 0
    participating_students_count: int = 0
    hostels: list[HostelOut] = []

    model_config = {"from_attributes": True}


class UniversityOut(BaseModel):
    id: int
    name: str
    short_code: str
    city: str
    state: str
    location: str
    description: str
    is_demo: bool = True
    active_pools_count: int = 0
    participating_students_count: int = 0
    campuses: list[CampusOut] = []

    model_config = {"from_attributes": True}


# --- Anonymous Participant Session & Campus Preferences ---
class StudentUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    campus_id: Optional[int] = None
    hostel_id: Optional[int] = None
    room_number: Optional[str] = Field(default=None, max_length=30)
    upi_id: Optional[str] = Field(default=None, max_length=100)


class SessionInitRequest(BaseModel):
    display_name: Optional[str] = Field(default=None, min_length=2, max_length=120)


class StudentOut(BaseModel):
    id: int
    session_id: Optional[str] = None
    guest_id: Optional[str] = None
    full_name: str
    role: str
    university_id: Optional[int] = None
    university_name: Optional[str] = None
    campus_id: int
    hostel_id: Optional[int] = None
    room_number: Optional[str] = None
    upi_id: Optional[str] = None
    campus_name: Optional[str] = None
    hostel_name: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Restaurants & Menu ---
class MenuItemOut(BaseModel):
    id: int
    restaurant_id: int
    name: str
    description: str
    category: str
    price: float
    is_veg: bool
    is_bestseller: bool
    image_url: str
    prep_time_mins: int
    is_available: bool

    model_config = {"from_attributes": True}


class RestaurantOut(BaseModel):
    id: int
    name: str
    slug: str
    cuisine_type: str
    description: str
    image_url: str
    rating: float
    prep_time_mins: int
    delivery_fee_solo: float
    platform_fee: float
    min_order_value: float
    campus_distance_km: float
    is_veg_only: bool
    is_active: bool
    compatible_tags: list[str] = []
    active_pool_count: int = 0

    model_config = {"from_attributes": True}


class RestaurantDetailOut(RestaurantOut):
    menu_items: list[MenuItemOut] = []


# --- Pools ---
class PoolCreate(BaseModel):
    restaurant_id: int
    title: Optional[str] = Field(default=None, max_length=180)
    hostel_id: Optional[int] = None
    pickup_point: Optional[str] = Field(default=None, max_length=200)
    min_participants: int = Field(default=3, ge=2, le=10)
    max_capacity: int = Field(default=5, ge=2, le=12)
    window_minutes: int = Field(default=20, ge=5, le=120)


class PoolMemberOut(BaseModel):
    id: int
    student_id: int
    student_name: str
    hostel_name: Optional[str] = None
    status: str
    has_items: bool = False
    has_paid: bool = False
    joined_at: datetime


class PoolOut(BaseModel):
    id: int
    code: str
    title: str
    creator_id: int
    creator_name: str
    university_id: Optional[int] = None
    university_name: Optional[str] = None
    campus_id: int
    campus_name: str
    hostel_id: Optional[int] = None
    hostel_name: Optional[str] = None
    restaurant_id: int
    restaurant_name: str
    restaurant_image: str
    restaurant_cuisine: str
    pickup_point: str
    min_participants: int
    max_capacity: int
    participant_count: int
    spots_left: int
    solo_delivery_fee: float
    current_shared_delivery_fee: float
    projected_full_shared_fee: float
    estimated_savings: float
    status: str
    closes_at: datetime
    seconds_remaining: int
    created_at: datetime
    is_member: bool = False
    my_member_status: Optional[str] = None
    delivery_stage: Optional[int] = None
    delivery_stage_label: Optional[str] = None


class PoolDetailOut(PoolOut):
    members: list[PoolMemberOut] = []
    pickup_instructions: str = ""
    pickup_lat: float = 0.0
    pickup_lng: float = 0.0
    delivery: Optional["DeliveryOut"] = None
    formation_prediction: Optional["PoolPredictionOut"] = None
    combined_items_count: int = 0
    combined_food_subtotal: float = 0.0
    combined_delivery_fee: float = 0.0
    combined_platform_fee: float = 0.0
    combined_pool_total: float = 0.0


# --- Cart & Orders ---
class CartItemAdd(BaseModel):
    menu_item_id: int
    quantity: int = Field(default=1, ge=1, le=20)
    special_instructions: Optional[str] = Field(default=None, max_length=255)


class CartItemUpdate(BaseModel):
    quantity: int = Field(..., ge=0, le=20)
    special_instructions: Optional[str] = Field(default=None, max_length=255)


class OrderItemOut(BaseModel):
    id: int
    menu_item_id: int
    item_name_snapshot: str
    unit_price_snapshot: float
    quantity: int
    line_total: float
    special_instructions: Optional[str] = None


class BillBreakdown(BaseModel):
    food_subtotal: float
    solo_delivery_fee: float
    shared_delivery_fee: float
    platform_fee: float
    solo_total: float
    pool_total: float
    savings_amount: float
    active_participants: int
    max_capacity: int
    projected_full_delivery_fee: float
    projected_full_total: float
    projected_full_savings: float
    assumptions: list[str]


class PaymentSummaryOut(BaseModel):
    id: int
    amount: float
    upi_id: str
    transaction_ref: str
    status: str
    is_simulated: bool
    paid_at: datetime

    model_config = {"from_attributes": True}


class SoloCartItemAdd(BaseModel):
    restaurant_id: int
    menu_item_id: int
    quantity: int = Field(default=1, ge=1, le=20)
    special_instructions: Optional[str] = Field(default=None, max_length=255)


class SoloCheckoutRequest(BaseModel):
    upi_id: str = Field(..., min_length=4, max_length=120)
    simulate_failure: bool = False


class PoolSuggestionOut(BaseModel):
    id: int
    order_id: int
    student_id: int
    university_id: Optional[int] = None
    university_name: Optional[str] = None
    campus_id: int
    campus_name: str
    restaurant_id: int
    restaurant_name: str
    restaurant_image: str
    target_pool_id: Optional[int] = None
    target_pool_code: Optional[str] = None
    compatible_count: int
    solo_delivery_fee: float
    estimated_shared_fee: float
    estimated_savings: float
    seconds_remaining: int
    expires_at: datetime
    status: str
    message: str
    created_at: datetime


class PoolSuggestionActionResponse(BaseModel):
    suggestion: PoolSuggestionOut
    pool: Optional["PoolDetailOut"] = None
    order: "OrderOut"
    message: str


class OrderOut(BaseModel):
    id: int
    pool_id: Optional[int] = None
    pool_code: Optional[str] = None
    pool_title: Optional[str] = None
    pool_status: Optional[str] = None
    order_source: str = "pool"
    campus_id: Optional[int] = None
    campus_name: Optional[str] = None
    university_name: Optional[str] = None
    student_id: int
    restaurant_id: int
    restaurant_name: str
    restaurant_image: str
    pickup_point: str
    status: str
    items: list[OrderItemOut] = []
    bill: BillBreakdown
    payment: Optional[PaymentSummaryOut] = None
    my_otp: Optional["OTPOut"] = None
    delivery_stage: Optional[int] = None
    delivery_stage_label: Optional[str] = None
    pending_suggestion: Optional[PoolSuggestionOut] = None
    created_at: datetime
    updated_at: datetime


# --- Payments ---
class PaymentCreate(BaseModel):
    order_id: int
    upi_id: str = Field(..., min_length=4, max_length=120)
    simulate_failure: bool = False


class PaymentOut(BaseModel):
    id: int
    order_id: int
    student_id: int
    pool_id: Optional[int] = None
    amount: float
    upi_id: str
    transaction_ref: str
    status: str
    is_simulated: bool
    paid_at: datetime
    otp_generated: Optional[str] = None

    model_config = {"from_attributes": True}


# --- Delivery & OTP ---
class DeliveryStageEvent(BaseModel):
    stage: int
    stage_code: str
    label: str
    timestamp: str
    note: str


class DeliveryOut(BaseModel):
    id: int
    pool_id: int
    current_stage: int
    stage_code: str
    stage_label: str
    rider_name: Optional[str] = None
    rider_phone: Optional[str] = None
    pickup_point: str
    eta_minutes: int
    stage_history: list[DeliveryStageEvent] = []
    updated_at: datetime

    model_config = {"from_attributes": True}


class DeliveryAdvanceRequest(BaseModel):
    target_stage: Optional[int] = Field(default=None, ge=1, le=7)
    note: Optional[str] = Field(default=None, max_length=255)


class OTPOut(BaseModel):
    id: int
    pool_id: Optional[int] = None
    order_id: int
    otp_code: str
    is_verified: bool
    verified_at: Optional[datetime] = None
    collected_at: Optional[datetime] = None
    verification_attempts: int
    max_attempts: int = 5
    expires_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class OTPVerifyRequest(BaseModel):
    order_id: int
    otp_code: str = Field(..., min_length=6, max_length=6)


class OTPVerifyResponse(BaseModel):
    verified: bool
    collected: bool
    message: str
    otp: OTPOut


# --- AI ---
class PoolPredictionOut(BaseModel):
    pool_id: int
    probability_percent: int
    likelihood_label: str
    is_heuristic: bool = True
    disclaimer: str
    factors: list[str]


class PoolRecommendationOut(BaseModel):
    pool: PoolOut
    match_score: int
    reasons: list[str]
    prediction: PoolPredictionOut


class AffordableFoodItemOut(BaseModel):
    menu_item: MenuItemOut
    restaurant_name: str
    restaurant_id: int
    active_pool_id: Optional[int] = None
    active_pool_code: Optional[str] = None
    estimated_pool_total: float
    estimated_solo_total: float
    estimated_savings: float
    reason: str


class AIAssistantRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=500)
    budget: Optional[float] = Field(default=None, ge=10, le=5000)


class AIAssistantResponse(BaseModel):
    answer: str
    mode: str  # "rule_based_local" | "llm_enhanced"
    llm_connected: bool
    suggested_pools: list[PoolOut] = []
    suggested_items: list[AffordableFoodItemOut] = []
    disclaimer: str


# --- Notifications & Dashboards ---
class NotificationOut(BaseModel):
    id: int
    title: str
    message: str
    type: str
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class SavingsDashboardOut(BaseModel):
    total_orders: int
    paid_orders: int
    collected_orders: int
    total_food_spent: float
    total_solo_would_have_paid: float
    total_pool_paid: float
    total_saved: float
    average_savings_per_order: float
    demo_example: BillBreakdown
    monthly_savings: list[dict[str, Any]]
    recent_savings_orders: list[OrderOut]


class AdminOverviewOut(BaseModel):
    active_pools_count: int
    total_pools_count: int
    registered_students_count: int
    total_orders_count: int
    paid_orders_count: int
    completed_orders_count: int
    successful_pickups_count: int
    total_estimated_savings: float
    pools: list[PoolOut]
    recent_orders: list[dict[str, Any]]
    recent_payments: list[dict[str, Any]]
    deliveries: list[dict[str, Any]]


class LivePoolMemberOut(BaseModel):
    student_id: int
    student_name: str
    hostel_name: Optional[str] = None
    status: str
    has_items: bool = False
    has_paid: bool = False
    food_subtotal: float = 0.0
    pool_total: float = 0.0


class LivePoolOut(BaseModel):
    id: int
    code: str
    title: str
    restaurant_id: int
    restaurant_name: str
    restaurant_image: str
    pickup_point: str
    status: str
    participant_count: int
    min_participants: int
    max_capacity: int
    spots_left: int
    total_items_count: int = 0
    solo_delivery_fee: float
    current_shared_delivery_fee: float
    aggregate_order_value: float
    closes_at: datetime
    seconds_remaining: int
    members: list[LivePoolMemberOut] = []


class LiveOrderSummaryOut(BaseModel):
    id: int
    pool_id: int
    pool_code: str
    student_id: int
    student_name: str
    restaurant_name: str
    item_count: int
    food_subtotal: float
    pool_total: float
    status: str
    updated_at: datetime


class LiveOrderingSummaryOut(BaseModel):
    total_students_ordering: int
    active_pools_count: int
    open_pools_count: int
    total_available_slots: int
    active_orders_count: int
    orders_with_items_count: int
    total_food_items_count: int = 0
    aggregate_order_value: float
    total_food_value: float
    pools: list[LivePoolOut]
    individual_orders: list[LiveOrderSummaryOut]
    updated_at: datetime


PoolDetailOut.model_rebuild()
OrderOut.model_rebuild()
PoolSuggestionActionResponse.model_rebuild()
