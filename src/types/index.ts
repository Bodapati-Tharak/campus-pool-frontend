export interface Hostel {
  id: number;
  campus_id: number;
  name: string;
  block_code: string;
  distance_to_gate_meters: number;
}

export interface Campus {
  id: number;
  university_id?: number | null;
  university_name?: string | null;
  name: string;
  short_code: string;
  city: string;
  address: string;
  pickup_point_name: string;
  pickup_point_lat: number;
  pickup_point_lng: number;
  pickup_instructions: string;
  is_demo?: boolean;
  active_pools_count?: number;
  participating_students_count?: number;
  hostels: Hostel[];
}

export interface University {
  id: number;
  name: string;
  short_code: string;
  city: string;
  state: string;
  location: string;
  description: string;
  is_demo: boolean;
  active_pools_count: number;
  participating_students_count: number;
  campuses: Campus[];
}

export interface Student {
  id: number;
  session_id?: string | null;
  guest_id?: string | null;
  full_name: string;
  role: string;
  university_id?: number | null;
  university_name?: string | null;
  campus_id: number;
  hostel_id: number | null;
  room_number: string | null;
  upi_id: string | null;
  campus_name: string | null;
  hostel_name: string | null;
  created_at: string;
}

export interface MenuItem {
  id: number;
  restaurant_id: number;
  name: string;
  description: string;
  category: string;
  price: number;
  is_veg: boolean;
  is_bestseller: boolean;
  image_url: string;
  prep_time_mins: number;
  is_available: boolean;
}

export interface Restaurant {
  id: number;
  name: string;
  slug: string;
  cuisine_type: string;
  description: string;
  image_url: string;
  rating: number;
  prep_time_mins: number;
  delivery_fee_solo: number;
  platform_fee: number;
  min_order_value: number;
  campus_distance_km: number;
  is_veg_only: boolean;
  is_active: boolean;
  compatible_tags: string[];
  active_pool_count: number;
}

export interface RestaurantDetail extends Restaurant {
  menu_items: MenuItem[];
}

export interface PoolPrediction {
  pool_id: number;
  probability_percent: number;
  likelihood_label: string;
  is_heuristic: boolean;
  disclaimer: string;
  factors: string[];
}

export interface DeliveryStageEvent {
  stage: number;
  stage_code: string;
  label: string;
  timestamp: string;
  note: string;
}

export interface Delivery {
  id: number;
  pool_id: number;
  current_stage: number;
  stage_code: string;
  stage_label: string;
  rider_name: string | null;
  rider_phone: string | null;
  pickup_point: string;
  eta_minutes: number;
  stage_history: DeliveryStageEvent[];
  updated_at: string;
}

export interface Pool {
  id: number;
  code: string;
  title: string;
  creator_id: number;
  creator_name: string;
  campus_id: number;
  campus_name: string;
  hostel_id: number | null;
  hostel_name: string | null;
  restaurant_id: number;
  restaurant_name: string;
  restaurant_image: string;
  restaurant_cuisine: string;
  pickup_point: string;
  min_participants: number;
  max_capacity: number;
  participant_count: number;
  spots_left: number;
  solo_delivery_fee: number;
  current_shared_delivery_fee: number;
  projected_full_shared_fee: number;
  estimated_savings: number;
  status: 'open' | 'locked' | 'ordered' | 'completed' | 'cancelled' | string;
  closes_at: string;
  seconds_remaining: number;
  created_at: string;
  is_member: boolean;
  my_member_status: string | null;
  delivery_stage: number | null;
  delivery_stage_label: string | null;
}

export interface PoolMember {
  id: number;
  student_id: number;
  student_name: string;
  hostel_name: string | null;
  status: string;
  has_items: boolean;
  has_paid: boolean;
  joined_at: string;
}

export interface PoolDetail extends Pool {
  members: PoolMember[];
  pickup_instructions: string;
  pickup_lat: number;
  pickup_lng: number;
  delivery: Delivery | null;
  formation_prediction: PoolPrediction | null;
  combined_items_count: number;
  combined_food_subtotal: number;
  combined_delivery_fee: number;
  combined_platform_fee: number;
  combined_pool_total: number;
}

export interface OrderItem {
  id: number;
  menu_item_id: number;
  item_name_snapshot: string;
  unit_price_snapshot: number;
  quantity: number;
  line_total: number;
  special_instructions: string | null;
}

export interface BillBreakdown {
  food_subtotal: number;
  solo_delivery_fee: number;
  shared_delivery_fee: number;
  platform_fee: number;
  solo_total: number;
  pool_total: number;
  savings_amount: number;
  active_participants: number;
  max_capacity: number;
  projected_full_delivery_fee: number;
  projected_full_total: number;
  projected_full_savings: number;
  assumptions: string[];
}

export interface PaymentSummary {
  id: number;
  amount: number;
  upi_id: string;
  transaction_ref: string;
  status: string;
  is_simulated: boolean;
  paid_at: string;
}

export interface PoolSuggestion {
  id: number;
  order_id: number;
  student_id: number;
  university_id?: number | null;
  university_name?: string | null;
  campus_id: number;
  campus_name: string;
  restaurant_id: number;
  restaurant_name: string;
  restaurant_image: string;
  target_pool_id: number | null;
  target_pool_code: string | null;
  compatible_count: number;
  solo_delivery_fee: number;
  estimated_shared_fee: number;
  estimated_savings: number;
  seconds_remaining: number;
  expires_at: string;
  status: 'pending' | 'accepted' | 'declined' | 'expired' | string;
  message: string;
  created_at: string;
}

export interface PoolSuggestionActionResponse {
  suggestion: PoolSuggestion;
  pool: PoolDetail | null;
  order: Order;
  message: string;
}

export interface OTPInfo {
  id: number;
  pool_id: number | null;
  order_id: number;
  otp_code: string;
  is_verified: boolean;
  verified_at: string | null;
  collected_at: string | null;
  verification_attempts: number;
}

export interface Order {
  id: number;
  pool_id: number | null;
  pool_code: string | null;
  pool_title: string | null;
  pool_status: string | null;
  order_source?: 'solo' | 'pool' | string;
  campus_id?: number | null;
  campus_name?: string | null;
  university_name?: string | null;
  student_id: number;
  restaurant_id: number;
  restaurant_name: string;
  restaurant_image: string;
  pickup_point: string;
  status: 'cart' | 'placed' | 'paid' | 'cancelled' | string;
  items: OrderItem[];
  bill: BillBreakdown;
  payment: PaymentSummary | null;
  my_otp: OTPInfo | null;
  delivery_stage: number | null;
  delivery_stage_label: string | null;
  pending_suggestion?: PoolSuggestion | null;
  created_at: string;
  updated_at: string;
}

export interface PaymentOut extends PaymentSummary {
  order_id: number;
  student_id: number;
  pool_id: number | null;
  otp_generated: string | null;
}

export interface OTPVerifyResponse {
  verified: boolean;
  collected: boolean;
  message: string;
  otp: OTPInfo;
}

export interface PoolRecommendation {
  pool: Pool;
  match_score: number;
  reasons: string[];
  prediction: PoolPrediction;
}

export interface AffordableFoodItem {
  menu_item: MenuItem;
  restaurant_name: string;
  restaurant_id: number;
  active_pool_id: number | null;
  active_pool_code: string | null;
  estimated_pool_total: number;
  estimated_solo_total: number;
  estimated_savings: number;
  reason: string;
}

export interface AIAssistantResponse {
  answer: string;
  mode: 'rule_based_local' | 'llm_enhanced' | string;
  llm_connected: boolean;
  suggested_pools: Pool[];
  suggested_items: AffordableFoodItem[];
  disclaimer: string;
}

export interface Notification {
  id: number;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
}

export interface SavingsDashboard {
  total_orders: number;
  paid_orders: number;
  collected_orders: number;
  total_food_spent: number;
  total_solo_would_have_paid: number;
  total_pool_paid: number;
  total_saved: number;
  average_savings_per_order: number;
  demo_example: BillBreakdown;
  monthly_savings: { month: string; orders: number; saved: number; spent: number }[];
  recent_savings_orders: Order[];
}

export interface AdminOverview {
  active_pools_count: number;
  total_pools_count: number;
  registered_students_count: number;
  total_orders_count: number;
  paid_orders_count: number;
  completed_orders_count: number;
  successful_pickups_count: number;
  total_estimated_savings: number;
  pools: Pool[];
  recent_orders: {
    id: number;
    pool_code: string;
    student_name: string;
    restaurant_name: string;
    food_subtotal: number;
    pool_total: number;
    savings_amount: number;
    status: string;
    collected: boolean;
  }[];
  recent_payments: {
    id: number;
    transaction_ref: string;
    student_name: string;
    amount: number;
    upi_id: string;
    status: string;
    paid_at: string;
  }[];
  deliveries: {
    id: number;
    pool_id: number;
    pool_code: string;
    restaurant_name: string;
    current_stage: number;
    stage_label: string;
    rider_name: string | null;
    pickup_point: string;
    eta_minutes: number;
  }[];
}

export interface LivePoolMember {
  student_id: number;
  student_name: string;
  hostel_name: string | null;
  status: string;
  has_items: boolean;
  has_paid: boolean;
  food_subtotal: number;
  pool_total: number;
}

export interface LivePool {
  id: number;
  code: string;
  title: string;
  restaurant_id: number;
  restaurant_name: string;
  restaurant_image: string;
  pickup_point: string;
  status: string;
  participant_count: number;
  min_participants: number;
  max_capacity: number;
  spots_left: number;
  total_items_count: number;
  solo_delivery_fee: number;
  current_shared_delivery_fee: number;
  aggregate_order_value: number;
  closes_at: string;
  seconds_remaining: number;
  members: LivePoolMember[];
}

export interface LiveOrderSummary {
  id: number;
  pool_id: number;
  pool_code: string;
  student_id: number;
  student_name: string;
  restaurant_name: string;
  item_count: number;
  food_subtotal: number;
  pool_total: number;
  status: string;
  updated_at: string;
}

export interface LiveOrderingSummary {
  total_students_ordering: number;
  active_pools_count: number;
  open_pools_count: number;
  total_available_slots: number;
  active_orders_count: number;
  orders_with_items_count: number;
  total_food_items_count: number;
  aggregate_order_value: number;
  total_food_value: number;
  pools: LivePool[];
  individual_orders: LiveOrderSummary[];
  updated_at: string;
}
