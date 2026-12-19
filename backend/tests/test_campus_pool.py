from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta


def _session_headers(session_id: str) -> dict:
    return {"X-Session-ID": session_id}


def test_no_authentication_endpoints_and_open_access(client):
    # Auth endpoints must be completely eliminated
    assert client.post("/api/v1/auth/login", json={"email": "a@b.com", "password": "x"}).status_code == 404
    assert client.post("/api/v1/auth/register", json={"email": "a@b.com"}).status_code == 404

    # All discovery, live, AI, and simulator endpoints work without any auth or headers
    for path in (
        "/health",
        "/api/v1/integration/context",
        "/api/v1/campuses",
        "/api/v1/restaurants",
        "/api/v1/menu/search",
        "/api/v1/pools",
        "/api/v1/live/summary",
        "/api/v1/orders",
        "/api/v1/dashboard/savings",
        "/api/v1/ai/recommendations/pools",
        "/api/v1/ai/recommendations/food?budget=150",
        "/api/v1/admin/overview",
    ):
        resp = client.get(path)
        assert resp.status_code == 200, f"{path} returned {resp.status_code}: {resp.text}"

    # Integration contract explicitly reports hackathon demo mode and no fake Swiggy API access
    ctx_resp = client.get("/api/v1/integration/context").json()
    assert ctx_resp["integration_mode"] == "hackathon_demo"
    assert ctx_resp["auth_required"] is False
    assert ctx_resp["connected_to_swiggy_internal_apis"] is False

    # AI assistant works without auth
    ai_resp = client.post("/api/v1/ai/assistant", json={"question": "Which pool saves me the most?"})
    assert ai_resp.status_code == 200
    assert ai_resp.json()["mode"] == "rule_based_local"


def test_restaurant_retrieval_category_filter_and_menu_search(client):
    rests = client.get("/api/v1/restaurants").json()
    assert len(rests) == 10
    first_id = rests[0]["id"]

    detail = client.get(f"/api/v1/restaurants/{first_id}").json()
    assert detail["id"] == first_id
    assert len(detail["menu_items"]) >= 4

    veg_only = client.get("/api/v1/restaurants?veg_only=true").json()
    assert len(veg_only) >= 1
    assert all(r["is_veg_only"] for r in veg_only)

    biryani_only = client.get("/api/v1/restaurants?category=Biryani").json()
    assert len(biryani_only) >= 1
    assert any("Biryani" in r["name"] for r in biryani_only)

    search_res = client.get("/api/v1/menu/search?max_price=99").json()
    assert len(search_res) >= 4
    assert all(entry["item"]["price"] <= 99.0 for entry in search_res)


def test_pool_creation_joining_capacity_and_leave_isolation(client):
    s1 = _session_headers("sess_alpha_1111")
    s2 = _session_headers("sess_beta_2222")
    s3 = _session_headers("sess_gamma_3333")

    rest = client.get("/api/v1/restaurants").json()[0]
    menu_item = client.get(f"/api/v1/restaurants/{rest['id']}").json()["menu_items"][0]

    # Create pool with capacity=2
    created = client.post(
        "/api/v1/pools",
        headers=s1,
        json={
            "restaurant_id": rest["id"],
            "title": "Capacity 2 Test Pool",
            "min_participants": 2,
            "max_capacity": 2,
            "window_minutes": 15,
        },
    )
    assert created.status_code == 201, created.text
    pool = created.json()
    pool_id = pool["id"]
    assert pool["participant_count"] == 1

    # Session 2 joins (2/2)
    j1 = client.post(f"/api/v1/pools/{pool_id}/join", headers=s2)
    assert j1.status_code == 200
    assert j1.json()["participant_count"] == 2
    assert j1.json()["spots_left"] == 0

    # Session 3 cannot exceed max capacity
    j2 = client.post(f"/api/v1/pools/{pool_id}/join", headers=s3)
    assert j2.status_code == 400
    assert "maximum" in j2.json()["detail"].lower()

    # Session 1 and Session 2 add items to their independent carts
    c1 = client.post(
        f"/api/v1/pools/{pool_id}/my-cart/items",
        headers=s1,
        json={"menu_item_id": menu_item["id"], "quantity": 1},
    ).json()
    c2 = client.post(
        f"/api/v1/pools/{pool_id}/my-cart/items",
        headers=s2,
        json={"menu_item_id": menu_item["id"], "quantity": 2},
    ).json()
    assert c1["id"] != c2["id"]
    assert c1["bill"]["food_subtotal"] == menu_item["price"]
    assert c2["bill"]["food_subtotal"] == menu_item["price"] * 2

    # Combined pool summary aggregates items across both separate carts
    detail = client.get(f"/api/v1/pools/{pool_id}", headers=s1).json()
    assert detail["combined_items_count"] == 3
    assert detail["combined_food_subtotal"] == round(menu_item["price"] * 3, 2)

    # Session 2 leaves pool -> Session 1's order remains active!
    left = client.post(f"/api/v1/pools/{pool_id}/leave", headers=s2)
    assert left.status_code == 200
    assert left.json()["remaining_participants"] == 1

    s1_order_after = client.get(f"/api/v1/orders/{c1['id']}", headers=s1).json()
    assert s1_order_after["status"] == "placed"


def test_concurrent_pool_joining_respects_capacity(concurrent_client):
    creator_h = _session_headers("sess_conc_creator")
    rest = concurrent_client.get("/api/v1/restaurants").json()[0]

    created = concurrent_client.post(
        "/api/v1/pools",
        headers=creator_h,
        json={
            "restaurant_id": rest["id"],
            "title": "Concurrency Guard Pool",
            "min_participants": 2,
            "max_capacity": 3,  # Only 2 remaining spots
            "window_minutes": 20,
        },
    ).json()
    pool_id = created["id"]

    joiners = [f"sess_conc_joiner_{i}" for i in range(6)]
    with ThreadPoolExecutor(max_workers=6) as executor:
        responses = list(
            executor.map(
                lambda sid: concurrent_client.post(
                    f"/api/v1/pools/{pool_id}/join",
                    headers=_session_headers(sid),
                ),
                joiners,
            )
        )

    successes = [r for r in responses if r.status_code == 200]
    rejections = [r for r in responses if r.status_code == 400]
    assert len(successes) == 2
    assert len(rejections) == 4

    final_pool = concurrent_client.get(f"/api/v1/pools/{pool_id}").json()
    assert final_pool["participant_count"] == 3
    assert final_pool["spots_left"] == 0


def test_exact_bill_calculation_demo_99_five_students(client):
    # Seeded Pool CP-4012 (Green Bowl Kitchen) has 4 members; new anonymous visitor joins as 5th and orders ₹99 item!
    headers = _session_headers("sess_demo99_student")

    pool = client.get("/api/v1/pools/by-code/CP-4012", headers=headers).json()
    assert pool["participant_count"] == 4

    joined = client.post(f"/api/v1/pools/{pool['id']}/join", headers=headers).json()
    assert joined["participant_count"] == 5

    rest = client.get(f"/api/v1/restaurants/{pool['restaurant_id']}").json()
    item_99 = next(m for m in rest["menu_items"] if m["price"] == 99.0)

    order = client.post(
        f"/api/v1/pools/{pool['id']}/my-cart/items",
        headers=headers,
        json={"menu_item_id": item_99["id"], "quantity": 1},
    ).json()

    bill = order["bill"]
    assert bill["food_subtotal"] == 99.0
    assert bill["solo_delivery_fee"] == 40.0
    assert bill["shared_delivery_fee"] == 8.0
    assert bill["platform_fee"] == 5.0
    assert bill["solo_total"] == 144.0
    assert bill["pool_total"] == 112.0
    assert bill["savings_amount"] == 32.0


def test_payment_duplicate_prevention_otp_verification_and_privacy(client):
    s1_h = _session_headers("sess_pay_one_1001")
    s2_h = _session_headers("sess_pay_two_2002")

    pool = client.get("/api/v1/pools/by-code/CP-4012", headers=s1_h).json()
    client.post(f"/api/v1/pools/{pool['id']}/join", headers=s1_h)
    rest = client.get(f"/api/v1/restaurants/{pool['restaurant_id']}").json()
    item_99 = next(m for m in rest["menu_items"] if m["price"] == 99.0)

    order = client.post(
        f"/api/v1/pools/{pool['id']}/my-cart/items",
        headers=s1_h,
        json={"menu_item_id": item_99["id"], "quantity": 1},
    ).json()

    # Failure simulation does not mark order paid
    fail_pay = client.post(
        "/api/v1/payments",
        headers=s1_h,
        json={"order_id": order["id"], "upi_id": "student1@okaxis", "simulate_failure": True},
    )
    assert fail_pay.status_code == 402

    # Simulated payment succeeds and generates 6-digit OTP
    pay = client.post(
        "/api/v1/payments",
        headers=s1_h,
        json={"order_id": order["id"], "upi_id": "student1@okaxis", "simulate_failure": False},
    )
    assert pay.status_code == 201, pay.text
    pay_data = pay.json()
    assert pay_data["amount"] == 112.0
    otp_code = pay_data["otp_generated"]
    assert len(otp_code) == 6 and otp_code.isdigit()

    # Duplicate payment prevented
    dup_pay = client.post(
        "/api/v1/payments",
        headers=s1_h,
        json={"order_id": order["id"], "upi_id": "student1@okaxis"},
    )
    assert dup_pay.status_code == 400
    assert "duplicate" in dup_pay.json()["detail"].lower()

    # Session 2 cannot view Session 1's order or OTP or verify it
    assert client.get(f"/api/v1/orders/{order['id']}", headers=s2_h).status_code == 403
    assert client.get(f"/api/v1/pickup/otp/{order['id']}", headers=s2_h).status_code == 403
    assert (
        client.post(
            "/api/v1/pickup/verify",
            headers=s2_h,
            json={"order_id": order["id"], "otp_code": otp_code},
        ).status_code
        == 403
    )

    # Incorrect OTP rejected
    wrong_otp = "000000" if otp_code != "000000" else "999999"
    bad_verify = client.post(
        "/api/v1/pickup/verify",
        headers=s1_h,
        json={"order_id": order["id"], "otp_code": wrong_otp},
    )
    assert bad_verify.status_code == 400

    # Correct OTP verified
    ok_verify = client.post(
        "/api/v1/pickup/verify",
        headers=s1_h,
        json={"order_id": order["id"], "otp_code": otp_code},
    )
    assert ok_verify.status_code == 200
    assert ok_verify.json()["verified"] is True
    assert ok_verify.json()["collected"] is True

    # Duplicate collection prevented
    dup_verify = client.post(
        "/api/v1/pickup/verify",
        headers=s1_h,
        json={"order_id": order["id"], "otp_code": otp_code},
    )
    assert dup_verify.status_code == 400
    assert "duplicate" in dup_verify.json()["detail"].lower()


def test_negative_security_otp_expiry_attempt_limit_and_headers(client, db_session):
    from app.core.database import utcnow
    from app.models.entities import PickupOTP
    from app.adapters import SimulatedPaymentGatewayAdapter

    # Mutating endpoint without session ID returns 400 (never 401)
    no_sess = client.post("/api/v1/pools", json={"restaurant_id": 1})
    assert no_sess.status_code == 400

    # Security headers & health check
    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["database_connected"] is True
    assert health.headers["x-content-type-options"] == "nosniff"
    assert health.headers["x-frame-options"] == "DENY"
    assert "x-request-id" in health.headers

    # Adapter contract sanity check
    gw = SimulatedPaymentGatewayAdapter()
    assert gw.charge_upi("test@okaxis", 112.0).success is True
    assert gw.charge_upi("test@okaxis", 112.0, simulate_failure=True).success is False

    s_h = _session_headers("sess_lockout_9001")

    # Empty cart payment rejected & invalid UPI rejected
    pool = client.get("/api/v1/pools/by-code/CP-4019", headers=s_h).json()
    client.post(f"/api/v1/pools/{pool['id']}/join", headers=s_h)
    cart = client.get(f"/api/v1/pools/{pool['id']}/my-cart", headers=s_h).json()

    empty_pay = client.post(
        "/api/v1/payments",
        headers=s_h,
        json={"order_id": cart["id"], "upi_id": "student@okaxis"},
    )
    assert empty_pay.status_code == 400

    # Add item then pay with invalid UPI
    rest = client.get(f"/api/v1/restaurants/{pool['restaurant_id']}").json()
    item = rest["menu_items"][0]
    cart = client.post(
        f"/api/v1/pools/{pool['id']}/my-cart/items",
        headers=s_h,
        json={"menu_item_id": item["id"], "quantity": 1},
    ).json()

    bad_upi = client.post(
        "/api/v1/payments",
        headers=s_h,
        json={"order_id": cart["id"], "upi_id": "invalid-upi-no-at"},
    )
    assert bad_upi.status_code == 400

    # Complete payment -> get OTP -> test attempt lockout
    pay = client.post(
        "/api/v1/payments",
        headers=s_h,
        json={"order_id": cart["id"], "upi_id": "student@okaxis"},
    ).json()
    wrong = "000000" if pay["otp_generated"] != "000000" else "999999"
    for _ in range(5):
        r = client.post(
            "/api/v1/pickup/verify",
            headers=s_h,
            json={"order_id": cart["id"], "otp_code": wrong},
        )
        assert r.status_code == 400

    locked = client.post(
        "/api/v1/pickup/verify",
        headers=s_h,
        json={"order_id": cart["id"], "otp_code": pay["otp_generated"]},
    )
    assert locked.status_code == 429

    # Test expired OTP check
    otp_row = db_session.query(PickupOTP).filter(PickupOTP.order_id == cart["id"]).first()
    assert otp_row is not None
    otp_row.expires_at = utcnow() - timedelta(minutes=5)
    otp_row.verification_attempts = 0
    db_session.commit()

    expired = client.post(
        "/api/v1/pickup/verify",
        headers=s_h,
        json={"order_id": cart["id"], "otp_code": pay["otp_generated"]},
    )
    assert expired.status_code == 400
    assert "expired" in expired.json()["detail"].lower()
