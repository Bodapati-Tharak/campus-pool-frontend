from datetime import timedelta
import random
from sqlalchemy.orm import Session

from app.core.database import utcnow
from app.models.entities import (
    Campus,
    Delivery,
    Hostel,
    MenuItem,
    Notification,
    Order,
    OrderItem,
    Payment,
    PickupOTP,
    Pool,
    PoolMember,
    PoolSuggestion,
    Restaurant,
    Student,
    University,
)


DELIVERY_STAGES = [
    (1, "order_placed", "Order placed", 35),
    (2, "restaurant_preparing", "Restaurant preparing", 28),
    (3, "ready_for_pickup", "Ready for pickup", 20),
    (4, "delivery_partner_assigned", "Delivery partner assigned", 15),
    (5, "on_the_way", "On the way", 8),
    (6, "arrived_pickup_point", "Arrived at campus pickup point", 2),
    (7, "completed", "Completed", 0),
]


def _make_stage_history(up_to_stage: int, pickup_point: str):
    now = utcnow()
    history = []
    for stage_num, code, label, _ in DELIVERY_STAGES[:up_to_stage]:
        ts = (now - timedelta(minutes=(up_to_stage - stage_num) * 5)).isoformat()
        note = f"Stage confirmed at {pickup_point}." if stage_num >= 6 else f"{label} update recorded."
        history.append(
            {
                "stage": stage_num,
                "stage_code": code,
                "label": label,
                "timestamp": ts,
                "note": note,
            }
        )
    return history


def clear_all_data(db: Session) -> None:
    db.query(PoolSuggestion).delete()
    db.query(Notification).delete()
    db.query(PickupOTP).delete()
    db.query(Payment).delete()
    db.query(Delivery).delete()
    db.query(OrderItem).delete()
    db.query(Order).delete()
    db.query(PoolMember).delete()
    db.query(Pool).delete()
    db.query(MenuItem).delete()
    db.query(Restaurant).delete()
    db.query(Student).delete()
    db.query(Hostel).delete()
    db.query(Campus).delete()
    db.query(University).delete()
    db.commit()


UNIVERSITIES_SPEC = [
    {
        "name": "Shiv Nadar University Chennai",
        "short_code": "SNUC",
        "city": "Chennai",
        "state": "Tamil Nadu",
        "location": "Rajiv Gandhi Salai (OMR), Kalavakkam, Chennai 603110",
        "description": "Demo university campus along OMR featuring hostel dining clusters and shared evening gate drops.",
        "campus_name": "SNU Chennai Main Campus",
        "campus_code": "SNUC-MAIN",
        "pickup_point": "Main Gate Parcel Shelf (Near Security Block A)",
        "lat": 12.7510,
        "lng": 80.1973,
        "instructions": "Collect orders at the Main Gate Parcel Shelf opposite Hostel Tower 1. Show your individual 6-digit pickup OTP.",
        "hostels": [
            ("Kaveri Hostel", "KV-1", 210),
            ("Vaigai Hostel", "VG-2", 260),
            ("Tamiraparani Block", "TP-3", 320),
        ],
    },
    {
        "name": "IIT Madras",
        "short_code": "IITM",
        "city": "Chennai",
        "state": "Tamil Nadu",
        "location": "IIT P.O., Adyar, Chennai 600036",
        "description": "Demo residential campus with active hostel zones ideal for late-night food pooling.",
        "campus_name": "IIT Madras Hostel Zone",
        "campus_code": "IITM-MAIN",
        "pickup_point": "Main Gate Food Drop Bay (Near Gajendra Circle Shuttle)",
        "lat": 12.9916,
        "lng": 80.2336,
        "instructions": "Meet the delivery partner at the designated hostel zone parcel desk. Verify your unique OTP before pickup.",
        "hostels": [
            ("Alakananda Hostel", "AL-1", 280),
            ("Ganga Hostel", "GG-2", 240),
            ("Sharavati Hostel", "SH-3", 350),
        ],
    },
    {
        "name": "Anna University",
        "short_code": "AU",
        "city": "Chennai",
        "state": "Tamil Nadu",
        "location": "Sardar Patel Road, Guindy, Chennai 600025",
        "description": "Demo engineering campus combining CEG & ACT hostel deliveries at one pickup bay.",
        "campus_name": "Anna University Guindy Campus",
        "campus_code": "AU-GUINDY",
        "pickup_point": "CEG Hostel Gate Parcel Stand",
        "lat": 13.0109,
        "lng": 80.2354,
        "instructions": "Pick up from the CEG Hostel Gate parcel counter after confirming your personal OTP.",
        "hostels": [
            ("Thamirabharani Hostel", "TH-1", 220),
            ("Kurinji Hostel", "KU-2", 190),
            ("Mullai Block", "MU-3", 270),
        ],
    },
    {
        "name": "SRM Institute of Science and Technology",
        "short_code": "SRM",
        "city": "Chennai",
        "state": "Tamil Nadu",
        "location": "SRM Nagar, Kattankulathur, Chennai 603203",
        "description": "Demo multi-hostel township with frequent shared dinner pools from nearby eateries.",
        "campus_name": "SRM Kattankulathur Campus",
        "campus_code": "SRM-KTR",
        "pickup_point": "Arch Gate Delivery Bay (Adjacent to Java Green)",
        "lat": 12.8231,
        "lng": 80.0444,
        "instructions": "Collect orders at the Arch Gate delivery bay. Show your individual pickup OTP to release your bag.",
        "hostels": [
            ("Nelson Mandela Hostel", "NM-1", 310),
            ("Kaari Hostel", "KR-2", 240),
            ("Meenakshi Hostel", "MK-3", 260),
        ],
    },
    {
        "name": "VIT Chennai",
        "short_code": "VITC",
        "city": "Chennai",
        "state": "Tamil Nadu",
        "location": "Vandalur-Kelambakkam Road, Chennai 600127",
        "description": "Demo residential campus with A/B/C hostel blocks pooling evening snacks and meals.",
        "campus_name": "VIT Chennai Campus",
        "campus_code": "VITC-MAIN",
        "pickup_point": "Main Gate Parcel Counter (Near Block A Walkway)",
        "lat": 12.8406,
        "lng": 80.1534,
        "instructions": "Collect orders at the Main Gate Parcel Counter. Present your personal 6-digit OTP.",
        "hostels": [
            ("A Block Hostel", "AB-1", 200),
            ("B Block Hostel", "BB-2", 280),
            ("C Block Hostel", "CB-3", 330),
        ],
    },
    {
        "name": "Hindustan Institute of Technology and Science",
        "short_code": "HITS",
        "city": "Chennai",
        "state": "Tamil Nadu",
        "location": "Rajiv Gandhi Salai (OMR), Padur, Chennai 603103",
        "description": "Demo OMR engineering campus pooling lunch and dinner orders at Gate 1.",
        "campus_name": "HITS Padur Campus",
        "campus_code": "HITS-OMR",
        "pickup_point": "Gate 1 Student Pickup Shelter",
        "lat": 12.8007,
        "lng": 80.2241,
        "instructions": "Pick up at Gate 1 shelter next to the security desk. Confirm your individual OTP.",
        "hostels": [
            ("Jupiter Hostel", "JP-1", 230),
            ("Neptune Hostel", "NP-2", 250),
            ("Venus Block", "VN-3", 290),
        ],
    },
    {
        "name": "Amrita Vishwa Vidyapeetham",
        "short_code": "AVV",
        "city": "Coimbatore",
        "state": "Tamil Nadu",
        "location": "Amritanagar, Ettimadai, Coimbatore 641112",
        "description": "Demo hillside residential campus with shared gate delivery coordination.",
        "campus_name": "Amrita Coimbatore Campus",
        "campus_code": "AVV-CBE",
        "pickup_point": "Main Entrance Courier & Food Hub",
        "lat": 10.9027,
        "lng": 76.9006,
        "instructions": "Collect orders at the Main Entrance Courier & Food Hub with your 6-digit pickup OTP.",
        "hostels": [
            ("Vashishta Bhavanam", "VB-1", 310),
            ("Agastya Bhavanam", "AB-1", 260),
            ("Maitreyi Bhavanam", "MB-2", 280),
        ],
    },
    {
        "name": "Saveetha Institute of Medical and Technical Sciences",
        "short_code": "SIMATS",
        "city": "Chennai",
        "state": "Tamil Nadu",
        "location": "Saveetha Nagar, Thandalam, Chennai 602105",
        "description": "Demo medical & engineering campus coordinating shared hostel deliveries.",
        "campus_name": "SIMATS Thandalam Campus",
        "campus_code": "SIMATS-TH",
        "pickup_point": "Central Hostel Gate Parcel Desk",
        "lat": 13.0268,
        "lng": 80.0160,
        "instructions": "Collect your individual sealed packet at Central Hostel Gate using your pickup OTP.",
        "hostels": [
            ("Cauvery Hostel", "CH-1", 190),
            ("Narmada Hostel", "NH-2", 240),
            ("Krishna Block", "KB-3", 300),
        ],
    },
]


RESTAURANTS_SPEC = [
    {
        "name": "Pizza Corner",
        "slug": "pizza-corner",
        "cuisine_type": "Pizza, Italian & Garlic Bread",
        "description": "Demo stone-baked campus pizzas, cheese bursts, and late-night combo slices.",
        "image_url": "/images/rest-pizza.svg",
        "rating": 4.4,
        "prep_time_mins": 22,
        "delivery_fee_solo": 40.0,
        "platform_fee": 5.0,
        "min_order_value": 99.0,
        "campus_distance_km": 1.8,
        "is_veg_only": False,
        "compatible_tags": ["pizza", "italian", "snacks", "dinner", "late-night"],
        "items": [
            ("Classic Margherita Slice Box", "Crispy hand-tossed base with mozzarella and basil.", "Pizza", 119.0, True, True, "/images/food-pizza.svg", 16),
            ("Paneer Tikka Personal Pizza", "Smoky tandoori paneer, onions, capsicum and jalapenos.", "Pizza", 149.0, True, True, "/images/food-pizza.svg", 18),
            ("Farmhouse Veggie Pizza", "Loaded corn, olives, peppers, onion and extra cheese.", "Pizza", 169.0, True, False, "/images/food-pizza.svg", 18),
            ("Pepper Chicken Pizza", "Spiced grilled chicken, red paprika and cheddar blend.", "Pizza", 189.0, False, True, "/images/food-pizza.svg", 20),
            ("Cheesy Garlic Breadsticks", "Four buttered herb breadsticks with warm cheese dip.", "Snacks", 99.0, True, True, "/images/food-pizza.svg", 12),
            ("Peri Peri Wedges", "Baked crispy potato wedges tossed in peri peri dust.", "Snacks", 89.0, True, False, "/images/food-wrap.svg", 10),
            ("Choco Lava Cup", "Warm molten chocolate cake ideal for dessert split.", "Snacks", 79.0, True, False, "/images/food-chai.svg", 8),
            ("Mint Mojito Cooler", "Chilled lime-mint fizz to pair with hot pizza.", "Beverages", 59.0, True, False, "/images/food-chai.svg", 5),
        ],
    },
    {
        "name": "Burger Hub",
        "slug": "burger-hub",
        "cuisine_type": "Burgers, Fries & Shakes",
        "description": "Demo smash burgers, crispy veggie patties, and student saver combos.",
        "image_url": "/images/rest-burger.svg",
        "rating": 4.3,
        "prep_time_mins": 18,
        "delivery_fee_solo": 40.0,
        "platform_fee": 5.0,
        "min_order_value": 89.0,
        "campus_distance_km": 1.6,
        "is_veg_only": False,
        "compatible_tags": ["burgers", "fries", "snacks", "beverages"],
        "items": [
            ("Crispy Veg Crunch Burger", "Spiced potato patty, lettuce, pickled onion and mayo.", "Burgers", 99.0, True, True, "/images/food-burger.svg", 12),
            ("Classic Paneer Melt Burger", "Golden paneer fillet topped with smoky chipotle cheese.", "Burgers", 139.0, True, True, "/images/food-burger.svg", 14),
            ("Fiery Chicken Smash Burger", "Double-seared chicken patty with jalapeno slaw.", "Burgers", 159.0, False, True, "/images/food-burger.svg", 15),
            ("BBQ Double Cheese Burger", "Rich smoky barbecue glaze over double cheddar layers.", "Burgers", 179.0, False, False, "/images/food-burger.svg", 16),
            ("Salted Classic Fries", "Crispy golden crinkle fries tossed with sea salt.", "Snacks", 75.0, True, False, "/images/food-burger.svg", 8),
            ("Cheesy Jalapeno Fries", "Loaded fries topped with warm cheese sauce.", "Snacks", 109.0, True, True, "/images/food-burger.svg", 10),
            ("Veggie Cheese Wrap", "Toasted tortilla wrap with crispy patty and mint ranch.", "Snacks", 115.0, True, False, "/images/food-wrap.svg", 12),
            ("Cold Coffee Shake", "Thick blended espresso shake with ice cream.", "Beverages", 89.0, True, True, "/images/food-chai.svg", 6),
        ],
    },
    {
        "name": "Biryani House",
        "slug": "biryani-house",
        "cuisine_type": "Biryani & Hyderabadi",
        "description": "Demo dum biryani pots cooked with aged basmati, mirchi ka salan and raita.",
        "image_url": "/images/rest-biryani.svg",
        "rating": 4.6,
        "prep_time_mins": 26,
        "delivery_fee_solo": 40.0,
        "platform_fee": 5.0,
        "min_order_value": 109.0,
        "campus_distance_km": 2.4,
        "is_veg_only": False,
        "compatible_tags": ["biryani", "north-indian", "dinner", "popular"],
        "items": [
            ("Hyderabadi Veg Dum Biryani", "Fragrant saffron basmati with spiced veggies and raita.", "Biryani", 129.0, True, True, "/images/food-biryani.svg", 20),
            ("Paneer Subz Biryani", "Char-grilled paneer cubes layered in aromatic dum rice.", "Biryani", 159.0, True, True, "/images/food-biryani.svg", 22),
            ("Classic Chicken Dum Biryani", "Slow-cooked spiced chicken and fluffy basmati with salan.", "Biryani", 169.0, False, True, "/images/food-biryani.svg", 24),
            ("Boneless Chicken 65 Biryani", "Crispy tangy chicken 65 served over masala biryani.", "Biryani", 189.0, False, True, "/images/food-biryani.svg", 24),
            ("Egg Roast Biryani", "Two masala roasted eggs layered with biryani rice.", "Biryani", 139.0, False, False, "/images/food-biryani.svg", 20),
            ("Gobi 65 Starter", "Crispy cauliflower tossed with curry leaves and garlic.", "Snacks", 109.0, True, False, "/images/food-biryani.svg", 14),
            ("Double Ka Meetha", "Traditional saffron bread pudding with roasted cashews.", "Snacks", 79.0, True, False, "/images/food-thali.svg", 8),
            ("Sweet Rose Lassi", "Chilled thick yogurt drink scented with rose syrup.", "Beverages", 65.0, True, False, "/images/food-chai.svg", 5),
        ],
    },
    {
        "name": "South Indian Express",
        "slug": "south-indian-express",
        "cuisine_type": "South Indian, Dosa & Idli",
        "description": "Demo crispy dosas, soft mallige idlis, sambar and filter coffee from dawn to dinner.",
        "image_url": "/images/rest-dosa.svg",
        "rating": 4.5,
        "prep_time_mins": 16,
        "delivery_fee_solo": 40.0,
        "platform_fee": 5.0,
        "min_order_value": 69.0,
        "campus_distance_km": 1.2,
        "is_veg_only": True,
        "compatible_tags": ["south-indian", "breakfast", "budget", "veg"],
        "items": [
            ("Masala Dosa", "Crisp golden dosa filled with spiced potato masala & chutneys.", "South Indian", 89.0, True, True, "/images/food-dosa.svg", 12),
            ("Ghee Podi Roast Dosa", "Fragrant ghee-roasted dosa dusted with lentil podi.", "South Indian", 109.0, True, True, "/images/food-dosa.svg", 13),
            ("Steamed Idli (3 pcs)", "Soft rice cakes served with hot sambar and coconut chutney.", "South Indian", 69.0, True, True, "/images/food-dosa.svg", 10),
            ("Medu Vada Duo", "Two crispy urad dal fritters with ginger-coconut chutney.", "South Indian", 65.0, True, False, "/images/food-dosa.svg", 10),
            ("Onion Uttapam", "Thick savory pancake topped with onions, tomatoes & herbs.", "South Indian", 95.0, True, False, "/images/food-dosa.svg", 14),
            ("Pongal & Vada Combo", "Comforting pepper ghee ven pongal paired with one vada.", "South Indian", 115.0, True, True, "/images/food-thali.svg", 12),
            ("Curd Rice Bowl", "Tempered creamy curd rice with pomegranate and pickle.", "South Indian", 79.0, True, False, "/images/food-bowl.svg", 8),
            ("Kumbakonam Filter Coffee", "Classic brass-filter decoction coffee in flask pouch.", "Beverages", 49.0, True, True, "/images/food-chai.svg", 5),
        ],
    },
    {
        "name": "Momos Corner",
        "slug": "momos-corner",
        "cuisine_type": "Momos & Chinese",
        "description": "Demo steamed, pan-tossed & tandoori momos with spicy chutney and wok noodles.",
        "image_url": "/images/rest-momos.svg",
        "rating": 4.4,
        "prep_time_mins": 17,
        "delivery_fee_solo": 40.0,
        "platform_fee": 5.0,
        "min_order_value": 79.0,
        "campus_distance_km": 1.4,
        "is_veg_only": False,
        "compatible_tags": ["momos", "chinese", "snacks", "evening"],
        "items": [
            ("Steamed Veg Momos (6 pcs)", "Delicate dumplings packed with cabbage, carrot & ginger.", "Momos", 89.0, True, True, "/images/food-momos.svg", 12),
            ("Crispy Fried Veg Momos", "Golden crunchy momos served with fiery red garlic dip.", "Momos", 109.0, True, True, "/images/food-momos.svg", 14),
            ("Tandoori Paneer Momos", "Smoky marinated paneer momos finished with mint mayo.", "Momos", 139.0, True, True, "/images/food-momos.svg", 16),
            ("Steamed Chicken Momos (6 pcs)", "Juicy minced chicken dumplings with sesame chili oil.", "Momos", 119.0, False, True, "/images/food-momos.svg", 13),
            ("Veg Hakka Noodles", "Wok-tossed noodles with bell peppers, soy and spring onion.", "Chinese", 119.0, True, True, "/images/food-momos.svg", 15),
            ("Schezwan Fried Rice", "Spicy garlic-chili wok rice with crispy veggies.", "Chinese", 129.0, True, False, "/images/food-bowl.svg", 15),
            ("Chilli Paneer Dry", "Cottage cheese cubes glazed in spicy soy-pepper sauce.", "Chinese", 149.0, True, False, "/images/food-momos.svg", 16),
            ("Iced Peach Tea", "Chilled refreshing peach black tea for spicy momos.", "Beverages", 59.0, True, False, "/images/food-chai.svg", 5),
        ],
    },
    {
        "name": "Bowl Station",
        "slug": "bowl-station",
        "cuisine_type": "Healthy Bowls & Salads",
        "description": "Demo high-protein rice bowls, millet khichdi and wholesome student meal boxes.",
        "image_url": "/images/rest-bowl.svg",
        "rating": 4.6,
        "prep_time_mins": 20,
        "delivery_fee_solo": 40.0,
        "platform_fee": 5.0,
        "min_order_value": 99.0,
        "campus_distance_km": 1.5,
        "is_veg_only": True,
        "compatible_tags": ["healthy-bowls", "veg", "budget", "lunch"],
        "items": [
            ("Paneer Tikka Rice Bowl", "Grilled paneer over jeera rice with mint yogurt & slaw.", "Healthy bowls", 99.0, True, True, "/images/food-bowl.svg", 15),
            ("Rajma Chawal Bowl", "Slow-simmered Punjabi rajma with steamed basmati & onion.", "Healthy bowls", 119.0, True, True, "/images/food-bowl.svg", 14),
            ("Millet Dal Khichdi", "Protein-rich foxtail millet cooked gently with yellow dal.", "Healthy bowls", 109.0, True, False, "/images/food-bowl.svg", 16),
            ("Teriyaki Tofu Bowl", "Roasted tofu cubes with sesame rice & crisp broccoli.", "Healthy bowls", 149.0, True, True, "/images/food-bowl.svg", 16),
            ("Sprouts & Quinoa Salad", "Crunchy moong sprouts, quinoa, cucumber and lemon dressing.", "Healthy bowls", 129.0, True, False, "/images/food-bowl.svg", 10),
            ("Chole Masala Meal Box", "Hearty chickpea curry with cumin rice and fresh pickle.", "North Indian", 115.0, True, False, "/images/food-thali.svg", 15),
            ("Roasted Makhana Pack", "Tangy peri-peri fox nuts snack pouch.", "Snacks", 69.0, True, False, "/images/food-wrap.svg", 5),
            ("Fresh Lime Ginger Cooler", "Low-sugar electrolytes cooler with mint.", "Beverages", 55.0, True, False, "/images/food-chai.svg", 5),
        ],
    },
    {
        "name": "Hostel Tiffin Point",
        "slug": "hostel-tiffin-point",
        "cuisine_type": "South Indian & Home Tiffins",
        "description": "Demo pocket-friendly hostel meals, parottas, chapatis and comfort curries.",
        "image_url": "/images/rest-dosa.svg",
        "rating": 4.2,
        "prep_time_mins": 18,
        "delivery_fee_solo": 40.0,
        "platform_fee": 5.0,
        "min_order_value": 59.0,
        "campus_distance_km": 0.9,
        "is_veg_only": True,
        "compatible_tags": ["south-indian", "budget", "snacks", "dinner"],
        "items": [
            ("Chapati & Kurma Combo (3 pcs)", "Soft whole wheat chapatis with vegetable kurma.", "North Indian", 85.0, True, True, "/images/food-thali.svg", 12),
            ("Malabar Parotta Duo", "Flaky layered parottas served with rich salna.", "South Indian", 79.0, True, True, "/images/food-dosa.svg", 12),
            ("Kothu Veg Parotta", "Shredded parotta tossed on griddle with masala gravy.", "South Indian", 109.0, True, True, "/images/food-dosa.svg", 14),
            ("Podi Idli Toss", "Mini idlis sauteed in spiced gunpowder & ghee.", "South Indian", 89.0, True, False, "/images/food-dosa.svg", 10),
            ("Mini Meals Tiffin", "Rice, sambar, rasam, poriyal, curd and crispy appalam.", "South Indian", 119.0, True, True, "/images/food-thali.svg", 15),
            ("Lemon Rice Box", "Zesty tempered lemon rice with roasted peanuts.", "South Indian", 75.0, True, False, "/images/food-bowl.svg", 8),
            ("Crispy Bajji Platter", "Assorted onion and banana fritters with coconut chutney.", "Snacks", 69.0, True, False, "/images/food-wrap.svg", 10),
            ("Spiced Buttermilk", "Cool cumin-curry leaf chaas in sealed bottle.", "Beverages", 39.0, True, False, "/images/food-chai.svg", 4),
        ],
    },
    {
        "name": "Campus Cafe",
        "slug": "campus-cafe",
        "cuisine_type": "Beverages, Sandwiches & Snacks",
        "description": "Demo study-session cafe serving chai flasks, iced coffee, sandwiches and puffs.",
        "image_url": "/images/rest-burger.svg",
        "rating": 4.4,
        "prep_time_mins": 14,
        "delivery_fee_solo": 40.0,
        "platform_fee": 5.0,
        "min_order_value": 59.0,
        "campus_distance_km": 1.1,
        "is_veg_only": True,
        "compatible_tags": ["beverages", "snacks", "budget", "evening"],
        "items": [
            ("Masala Chai Flask (2 cups)", "Strong ginger-cardamom tea in insulated pouch.", "Beverages", 69.0, True, True, "/images/food-chai.svg", 8),
            ("Classic Iced Latte", "Fresh espresso over chilled milk and light syrup.", "Beverages", 99.0, True, True, "/images/food-chai.svg", 6),
            ("Belgian Chocolate Milkshake", "Rich cocoa milkshake topped with choco chips.", "Beverages", 119.0, True, False, "/images/food-chai.svg", 6),
            ("Bombay Grilled Sandwich", "Spiced potato, beetroot, mint chutney and cheese grill.", "Snacks", 95.0, True, True, "/images/food-wrap.svg", 10),
            ("Paneer Tikka Toastie", "Crispy sourdough stuffed with tangy paneer filling.", "Snacks", 125.0, True, False, "/images/food-wrap.svg", 12),
            ("Crispy Veg Puff (2 pcs)", "Flaky bakery puffs filled with spiced peas & potato.", "Snacks", 65.0, True, False, "/images/food-wrap.svg", 8),
            ("Cheese Maggi Bowl", "Classic campus noodles cooked with butter and cheese.", "Snacks", 89.0, True, True, "/images/food-momos.svg", 10),
            ("Banana Walnut Muffin", "Moist freshly baked muffin for midnight study fuel.", "Snacks", 75.0, True, False, "/images/food-chai.svg", 5),
        ],
    },
    {
        "name": "Spice Kitchen",
        "slug": "spice-kitchen",
        "cuisine_type": "North Indian, Curries & Thalis",
        "description": "Demo butter paneer, dal makhani, garlic naan and hearty student thalis.",
        "image_url": "/images/rest-biryani.svg",
        "rating": 4.5,
        "prep_time_mins": 25,
        "delivery_fee_solo": 40.0,
        "platform_fee": 5.0,
        "min_order_value": 109.0,
        "campus_distance_km": 2.2,
        "is_veg_only": False,
        "compatible_tags": ["north-indian", "dinner", "thali", "popular"],
        "items": [
            ("Student Deluxe Veg Thali", "Paneer curry, dal tadka, jeera rice, 2 rotis & gulab jamun.", "North Indian", 149.0, True, True, "/images/food-thali.svg", 20),
            ("Butter Paneer & Naan Combo", "Creamy tomato paneer masala with two butter naans.", "North Indian", 159.0, True, True, "/images/food-thali.svg", 20),
            ("Dal Makhani Rice Box", "Slow-simmered black lentils over aromatic basmati rice.", "North Indian", 129.0, True, True, "/images/food-bowl.svg", 18),
            ("Butter Chicken Bowl", "Tender tandoori chicken in velvety makhani gravy & rice.", "North Indian", 179.0, False, True, "/images/food-biryani.svg", 22),
            ("Kadhai Chicken & Roti", "Wok-tossed spiced chicken with bell peppers & 2 rotis.", "North Indian", 185.0, False, False, "/images/food-thali.svg", 22),
            ("Aloo Paratha Duo", "Stuffed spiced potato flatbreads with curd & pickle.", "North Indian", 109.0, True, True, "/images/food-thali.svg", 15),
            ("Paneer Kathi Roll", "Flaky paratha roll packed with smoky paneer & onion.", "Snacks", 119.0, True, False, "/images/food-wrap.svg", 12),
            ("Mango Lassi", "Creamy Alphonso mango yogurt drink.", "Beverages", 75.0, True, False, "/images/food-chai.svg", 5),
        ],
    },
    {
        "name": "Fresh Bites",
        "slug": "fresh-bites",
        "cuisine_type": "Wraps, Healthy Bowls & Snacks",
        "description": "Demo fresh wraps, protein bowls, fruit cups and guilt-free evening bites.",
        "image_url": "/images/rest-bowl.svg",
        "rating": 4.4,
        "prep_time_mins": 16,
        "delivery_fee_solo": 40.0,
        "platform_fee": 5.0,
        "min_order_value": 89.0,
        "campus_distance_km": 1.3,
        "is_veg_only": True,
        "compatible_tags": ["healthy-bowls", "snacks", "beverages", "veg"],
        "items": [
            ("Mediterranean Falafel Wrap", "Crispy chickpea falafel with hummus and crunchy greens.", "Snacks", 129.0, True, True, "/images/food-wrap.svg", 12),
            ("Grilled Paneer Protein Bowl", "High-protein paneer, corn, black beans and herb rice.", "Healthy bowls", 139.0, True, True, "/images/food-bowl.svg", 14),
            ("Avocado Corn Salad", "Zesty sweet corn, cucumber, tomatoes and seeds.", "Healthy bowls", 149.0, True, False, "/images/food-bowl.svg", 10),
            ("Mexican Burrito Bowl", "Cilantro rice, spiced kidney beans, salsa and sour cream.", "Healthy bowls", 155.0, True, True, "/images/food-bowl.svg", 15),
            ("Oats & Berry Smoothie Bowl", "Chilled yogurt oats topped with seasonal fruit.", "Healthy bowls", 119.0, True, False, "/images/food-bowl.svg", 8),
            ("Hummus & Pita Platter", "Velvety garlic hummus with warm toasted pita triangles.", "Snacks", 109.0, True, False, "/images/food-wrap.svg", 10),
            ("Fresh Cut Fruit Cup", "Seasonal watermelon, pineapple, papaya and apple.", "Snacks", 79.0, True, True, "/images/food-bowl.svg", 5),
            ("Watermelon Mint Juice", "Cold-pressed hydrating summer juice, zero added sugar.", "Beverages", 69.0, True, True, "/images/food-chai.svg", 5),
        ],
    },
]


def seed_database(db: Session, force_reset: bool = False) -> dict:
    if force_reset:
        clear_all_data(db)
    else:
        existing_unis = db.query(University).count()
        existing_campuses = db.query(Campus).count()
        existing_hostels = db.query(Hostel).count()
        existing_rests = db.query(Restaurant).count()
        existing_items = db.query(MenuItem).count()
        if (
            existing_unis >= 8
            and existing_campuses >= 8
            and existing_hostels >= 24
            and existing_rests >= 10
            and existing_items >= 80
        ):
            return {"seeded": False, "message": "Database already contains complete demo data."}
        # Upgrade older partial seed data cleanly
        if (
            existing_unis < 8
            or existing_campuses < 8
            or existing_hostels < 24
            or existing_rests < 10
            or existing_items < 80
        ):
            clear_all_data(db)

    # 1. Seed 8 Demo Universities, Campuses & Hostels
    universities: list[University] = []
    campuses: list[Campus] = []
    hostels_by_campus: dict[int, list[Hostel]] = {}

    for u_spec in UNIVERSITIES_SPEC:
        uni = University(
            name=u_spec["name"],
            short_code=u_spec["short_code"],
            city=u_spec["city"],
            state=u_spec["state"],
            location=u_spec["location"],
            description=u_spec["description"],
            is_demo=True,
        )
        db.add(uni)
        db.flush()
        universities.append(uni)

        campus = Campus(
            university_id=uni.id,
            name=u_spec["campus_name"],
            short_code=u_spec["campus_code"],
            city=u_spec["city"],
            address=u_spec["location"],
            pickup_point_name=u_spec["pickup_point"],
            pickup_point_lat=u_spec["lat"],
            pickup_point_lng=u_spec["lng"],
            pickup_instructions=u_spec["instructions"],
            is_demo=True,
        )
        db.add(campus)
        db.flush()
        campuses.append(campus)

        campus_hostels: list[Hostel] = []
        for h_name, h_code, h_dist in u_spec["hostels"]:
            h = Hostel(
                campus_id=campus.id,
                name=h_name,
                block_code=h_code,
                distance_to_gate_meters=h_dist,
            )
            db.add(h)
            db.flush()
            campus_hostels.append(h)
        hostels_by_campus[campus.id] = campus_hostels

    snu_campus, iitm_campus, au_campus, srm_campus, vit_campus = campuses[:5]

    # 2. Seed Demo Participants (anonymous demo personas — NO real login/passwords)
    def make_demo_student(name: str, handle: str, campus: Campus, hostel: Hostel, room: str) -> Student:
        st = Student(
            guest_id=None,
            full_name=name,
            email=f"{handle}@demo.campuspool.local",
            phone="0000000000",
            password_hash="!no-auth-demo-participant",
            role="student",
            campus_id=campus.id,
            hostel_id=hostel.id,
            room_number=room,
            upi_id=f"{handle}@okaxis",
        )
        db.add(st)
        db.flush()
        return st

    aarav = make_demo_student("Aarav (SNUC Demo)", "aarav.snu", snu_campus, hostels_by_campus[snu_campus.id][0], "KV-204")
    diya = make_demo_student("Diya (SNUC Demo)", "diya.snu", snu_campus, hostels_by_campus[snu_campus.id][0], "KV-312")
    rohan = make_demo_student("Rohan (SNUC Demo)", "rohan.snu", snu_campus, hostels_by_campus[snu_campus.id][1], "VG-108")
    meera = make_demo_student("Meera (SNUC Demo)", "meera.snu", snu_campus, hostels_by_campus[snu_campus.id][2], "TP-405")
    kabir = make_demo_student("Kabir (IITM Demo)", "kabir.iitm", iitm_campus, hostels_by_campus[iitm_campus.id][0], "AL-115")
    ananya = make_demo_student("Ananya (IITM Demo)", "ananya.iitm", iitm_campus, hostels_by_campus[iitm_campus.id][1], "GG-209")
    vikram = make_demo_student("Vikram (AU Demo)", "vikram.au", au_campus, hostels_by_campus[au_campus.id][0], "TH-104")
    priya = make_demo_student("Priya (SRM Demo)", "priya.srm", srm_campus, hostels_by_campus[srm_campus.id][0], "NM-210")
    karthik = make_demo_student("Karthik (VITC Demo)", "karthik.vitc", vit_campus, hostels_by_campus[vit_campus.id][0], "AB-305")

    # 3. Seed 10 Demo Restaurants × 8 Menu Items each (80 items)
    rest_map: dict[str, Restaurant] = {}
    menu_map: dict[str, list[MenuItem]] = {}

    for r_spec in RESTAURANTS_SPEC:
        items_spec = r_spec["items"]
        rest = Restaurant(
            name=r_spec["name"],
            slug=r_spec["slug"],
            cuisine_type=r_spec["cuisine_type"],
            description=r_spec["description"],
            image_url=r_spec["image_url"],
            rating=r_spec["rating"],
            prep_time_mins=r_spec["prep_time_mins"],
            delivery_fee_solo=r_spec["delivery_fee_solo"],
            platform_fee=r_spec["platform_fee"],
            min_order_value=r_spec["min_order_value"],
            campus_distance_km=r_spec["campus_distance_km"],
            is_veg_only=r_spec["is_veg_only"],
            is_active=True,
            compatible_tags=r_spec["compatible_tags"],
        )
        db.add(rest)
        db.flush()
        rest_map[rest.slug] = rest
        menu_items: list[MenuItem] = []
        for name, desc, cat, price, is_veg, is_best, img, prep in items_spec:
            mi = MenuItem(
                restaurant_id=rest.id,
                name=name,
                description=desc,
                category=cat,
                price=price,
                is_veg=is_veg,
                is_bestseller=is_best,
                image_url=img,
                prep_time_mins=prep,
                is_available=True,
            )
            db.add(mi)
            menu_items.append(mi)
        db.flush()
        menu_map[rest.slug] = menu_items

    now = utcnow()

    def create_seeded_pool(
        code: str,
        title: str,
        creator: Student,
        campus: Campus,
        hostel: Hostel,
        rest_slug: str,
        participants: list[tuple[Student, list[tuple[int, int]], bool]],
        status_val: str = "open",
        min_p: int = 3,
        max_cap: int = 5,
        closes_delta_mins: int = 25,
        delivery_stage: int | None = None,
    ) -> Pool:
        rest = rest_map[rest_slug]
        m_items = menu_map[rest_slug]
        pool = Pool(
            code=code,
            title=title,
            creator_id=creator.id,
            campus_id=campus.id,
            hostel_id=hostel.id,
            restaurant_id=rest.id,
            pickup_point=campus.pickup_point_name,
            min_participants=min_p,
            max_capacity=max_cap,
            status=status_val,
            closes_at=now + timedelta(minutes=closes_delta_mins),
            closed_at=now - timedelta(minutes=10) if status_val in ("ordered", "completed") else None,
        )
        db.add(pool)
        db.flush()

        active_count = max(1, len(participants))
        shared_fee = round(rest.delivery_fee_solo / active_count, 2)

        for idx, (student, item_pairs, paid) in enumerate(participants):
            pm = PoolMember(
                pool_id=pool.id,
                student_id=student.id,
                status="paid" if paid else "joined",
                joined_at=now - timedelta(minutes=max(1, 20 - idx * 3)),
            )
            db.add(pm)

            subtotal = 0.0
            order = Order(
                pool_id=pool.id,
                campus_id=campus.id,
                student_id=student.id,
                restaurant_id=rest.id,
                order_source="pool",
                solo_delivery_fee=rest.delivery_fee_solo,
                shared_delivery_fee=shared_fee,
                platform_fee=rest.platform_fee,
                status="paid" if paid else "cart",
                placed_at=now - timedelta(minutes=10 - idx) if paid else None,
            )
            db.add(order)
            db.flush()

            for item_idx, qty in item_pairs:
                mi = m_items[item_idx]
                subtotal += mi.price * qty
                db.add(
                    OrderItem(
                        order_id=order.id,
                        menu_item_id=mi.id,
                        item_name_snapshot=mi.name,
                        unit_price_snapshot=mi.price,
                        quantity=qty,
                    )
                )

            order.food_subtotal = round(subtotal, 2)
            order.solo_total = round(subtotal + rest.delivery_fee_solo + rest.platform_fee, 2) if subtotal > 0 else 0.0
            order.pool_total = round(subtotal + shared_fee + rest.platform_fee, 2) if subtotal > 0 else 0.0
            order.savings_amount = round(max(0.0, order.solo_total - order.pool_total), 2) if subtotal > 0 else 0.0

            if paid and subtotal > 0:
                db.add(
                    Payment(
                        order_id=order.id,
                        student_id=student.id,
                        pool_id=pool.id,
                        amount=order.pool_total,
                        upi_id=student.upi_id or f"demo{student.id}@okaxis",
                        transaction_ref=f"SIM-{code}-{student.id}-{random.randint(1000,9999)}",
                        status="success",
                        is_simulated=True,
                        paid_at=now - timedelta(minutes=5),
                    )
                )
                db.add(
                    PickupOTP(
                        pool_id=pool.id,
                        order_id=order.id,
                        student_id=student.id,
                        otp_code=f"{random.randint(100000, 999999)}",
                        is_verified=(status_val == "completed"),
                        verified_at=now if status_val == "completed" else None,
                        collected_at=now if status_val == "completed" else None,
                        expires_at=now + timedelta(minutes=180),
                    )
                )
                db.add(
                    Notification(
                        student_id=student.id,
                        title=f"Pool {code} payment confirmed",
                        message=f"Simulated UPI payment of ₹{order.pool_total:.0f} succeeded for {rest.name}. You saved ₹{order.savings_amount:.0f} on delivery!",
                        type="payment",
                        is_read=False,
                    )
                )
            else:
                db.add(
                    Notification(
                        student_id=student.id,
                        title=f"Joined Pool {code} ({rest.name})",
                        message=f"You are part of {title}. Pickup point: {campus.pickup_point_name}.",
                        type="pool",
                        is_read=False,
                    )
                )

        if delivery_stage is not None:
            st_num, st_code, st_label, eta = DELIVERY_STAGES[delivery_stage - 1]
            db.add(
                Delivery(
                    pool_id=pool.id,
                    current_stage=st_num,
                    stage_code=st_code,
                    stage_label=st_label,
                    rider_name="Arjun K. (Demo Rider)",
                    rider_phone="+91-98400-00000",
                    pickup_point=campus.pickup_point_name,
                    eta_minutes=eta,
                    stage_history=_make_stage_history(delivery_stage, campus.pickup_point_name),
                )
            )

        return pool

    # Rich pools across Shiv Nadar University Chennai (default demo campus!)
    create_seeded_pool(
        code="CP-4012",
        title="SNUC Bowl Station — Evening Saver Pool",
        creator=aarav,
        campus=snu_campus,
        hostel=hostels_by_campus[snu_campus.id][0],
        rest_slug="bowl-station",
        participants=[
            (aarav, [(0, 1)], False),
            (diya, [(1, 1)], False),
            (rohan, [(2, 1)], False),
            (meera, [(3, 1)], False),
        ],
        status_val="open",
        min_p=3,
        max_cap=5,
        closes_delta_mins=30,
    )
    create_seeded_pool(
        code="CP-4019",
        title="SNUC Pizza Corner — Late Night Slice Pool",
        creator=diya,
        campus=snu_campus,
        hostel=hostels_by_campus[snu_campus.id][1],
        rest_slug="pizza-corner",
        participants=[
            (diya, [(0, 1), (4, 1)], False),
            (rohan, [(1, 1)], False),
        ],
        status_val="open",
        min_p=3,
        max_cap=5,
        closes_delta_mins=25,
    )
    create_seeded_pool(
        code="CP-4025",
        title="SNUC Biryani House — Hostel Dinner Run",
        creator=rohan,
        campus=snu_campus,
        hostel=hostels_by_campus[snu_campus.id][0],
        rest_slug="biryani-house",
        participants=[
            (rohan, [(2, 1)], False),
            (meera, [(0, 1)], False),
        ],
        status_val="open",
        min_p=3,
        max_cap=6,
        closes_delta_mins=40,
    )
    create_seeded_pool(
        code="CP-3988",
        title="SNUC Momos Corner — Dispatched Demo Pool",
        creator=aarav,
        campus=snu_campus,
        hostel=hostels_by_campus[snu_campus.id][0],
        rest_slug="momos-corner",
        participants=[
            (aarav, [(0, 1)], True),
            (diya, [(2, 1)], True),
            (rohan, [(3, 1)], True),
        ],
        status_val="ordered",
        min_p=3,
        max_cap=5,
        closes_delta_mins=-5,
        delivery_stage=5,
    )

    # Pools for other universities (demonstrating strict university isolation!)
    create_seeded_pool(
        code="CP-5011",
        title="IIT Madras — South Indian Express Breakfast Pool",
        creator=kabir,
        campus=iitm_campus,
        hostel=hostels_by_campus[iitm_campus.id][0],
        rest_slug="south-indian-express",
        participants=[
            (kabir, [(0, 1), (7, 1)], False),
            (ananya, [(1, 1)], False),
        ],
        status_val="open",
        min_p=3,
        max_cap=5,
        closes_delta_mins=35,
    )
    create_seeded_pool(
        code="CP-6015",
        title="Anna University — Burger Hub Combo Pool",
        creator=vikram,
        campus=au_campus,
        hostel=hostels_by_campus[au_campus.id][0],
        rest_slug="burger-hub",
        participants=[
            (vikram, [(0, 1), (4, 1)], False),
        ],
        status_val="open",
        min_p=3,
        max_cap=5,
        closes_delta_mins=30,
    )
    create_seeded_pool(
        code="CP-7022",
        title="SRM KTR — Spice Kitchen Thali Pool",
        creator=priya,
        campus=srm_campus,
        hostel=hostels_by_campus[srm_campus.id][0],
        rest_slug="spice-kitchen",
        participants=[
            (priya, [(0, 1)], False),
        ],
        status_val="open",
        min_p=3,
        max_cap=5,
        closes_delta_mins=45,
    )
    create_seeded_pool(
        code="CP-8033",
        title="VIT Chennai — Fresh Bites Evening Pool",
        creator=karthik,
        campus=vit_campus,
        hostel=hostels_by_campus[vit_campus.id][0],
        rest_slug="fresh-bites",
        participants=[
            (karthik, [(1, 1)], False),
        ],
        status_val="open",
        min_p=3,
        max_cap=5,
        closes_delta_mins=40,
    )

    db.commit()
    return {
        "seeded": True,
        "universities": len(universities),
        "campuses": len(campuses),
        "hostels": sum(len(v) for v in hostels_by_campus.values()),
        "restaurants": len(rest_map),
        "menu_items": sum(len(v) for v in menu_map.values()),
        "message": f"Seeded {len(universities)} demo universities, {len(campuses)} campuses, {sum(len(v) for v in hostels_by_campus.values())} hostels, {len(rest_map)} demo restaurants, and {sum(len(v) for v in menu_map.values())} menu items.",
    }
