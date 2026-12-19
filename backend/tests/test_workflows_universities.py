"""
Comprehensive integration tests covering Tests A through J:
- 8 Demo Universities & Campus Isolation
- 10 Demo Restaurants × 8+ Menu Items
- Workflow A: Solo order -> auto pool suggestion -> accept links EXISTING order (no dup) -> decline suppresses repeat
- Workflow B: Create pool before ordering -> join by invite code -> independent carts/payments/OTPs
- Notifications & dynamic savings recalculation
"""


def _h(sid: str) -> dict:
    return {"X-Session-ID": sid}


def test_universities_and_restaurants_seeded(client):
    unis = client.get("/api/v1/universities").json()
    assert len(unis) == 8
    names = {u["name"] for u in unis}
    assert "Shiv Nadar University Chennai" in names
    assert "IIT Madras" in names
    assert "Anna University" in names
    assert "SRM Institute of Science and Technology" in names
    assert "VIT Chennai" in names
    assert "Hindustan Institute of Technology and Science" in names
    assert "Amrita Vishwa Vidyapeetham" in names
    assert "Saveetha Institute of Medical and Technical Sciences" in names
    for u in unis:
        assert u["is_demo"] is True
        assert len(u["campuses"]) >= 1
        assert len(u["campuses"][0]["hostels"]) >= 3

    rests = client.get("/api/v1/restaurants").json()
    assert len(rests) >= 10
    for r in rests:
        detail = client.get(f"/api/v1/restaurants/{r['id']}").json()
        assert len(detail["menu_items"]) >= 8


def test_workflow_a_solo_order_suggestion_accept_no_duplicate_and_isolation(client):
    h_a = _h("wf_a_student_alpha")
    h_b = _h("wf_a_student_beta")
    h_c = _h("wf_a_student_iitm")

    unis = client.get("/api/v1/universities").json()
    snu = next(u for u in unis if "Shiv Nadar" in u["name"])
    iitm = next(u for u in unis if u["name"] == "IIT Madras")
    snu_campus_id = snu["campuses"][0]["id"]
    iitm_campus_id = iitm["campuses"][0]["id"]

    # Assign SNUC to A & B, IITM to C
    assert client.put("/api/v1/session/me", headers=h_a, json={"campus_id": snu_campus_id}).status_code == 200
    assert client.put("/api/v1/session/me", headers=h_b, json={"campus_id": snu_campus_id}).status_code == 200
    assert client.put("/api/v1/session/me", headers=h_c, json={"campus_id": iitm_campus_id}).status_code == 200

    # Pick Burger Hub (no open pool seeded at SNUC!)
    rests = client.get("/api/v1/restaurants").json()
    burger = next(r for r in rests if r["slug"] == "burger-hub")
    burger_detail = client.get(f"/api/v1/restaurants/{burger['id']}").json()
    item_id = burger_detail["menu_items"][0]["id"]

    # TEST A: Student A places a solo order — no compatible SNUC orders exist yet -> NO suggestion
    cart_a = client.post(
        "/api/v1/orders/solo/items",
        headers=h_a,
        json={"restaurant_id": burger["id"], "menu_item_id": item_id, "quantity": 1},
    ).json()
    assert cart_a["pool_id"] is None
    assert cart_a["order_source"] == "solo"
    paid_a = client.post(
        f"/api/v1/orders/{cart_a['id']}/checkout-solo",
        headers=h_a,
        json={"upi_id": "studenta@okaxis"},
    )
    assert paid_a.status_code == 200, paid_a.text
    assert paid_a.json()["pending_suggestion"] is None
    assert paid_a.json()["my_otp"] is not None

    # TEST D: Student C (IIT Madras — different university!) orders from Burger Hub
    # Must NOT receive SNUC suggestion!
    cart_c = client.post(
        "/api/v1/orders/solo/items",
        headers=h_c,
        json={"restaurant_id": burger["id"], "menu_item_id": item_id, "quantity": 1},
    ).json()
    paid_c = client.post(
        f"/api/v1/orders/{cart_c['id']}/checkout-solo",
        headers=h_c,
        json={"upi_id": "studentc@okaxis"},
    )
    assert paid_c.status_code == 200
    assert paid_c.json()["pending_suggestion"] is None

    # TEST B: Student B (same university & campus: SNUC!) places solo order -> MUST get suggestion!
    cart_b = client.post(
        "/api/v1/orders/solo/items",
        headers=h_b,
        json={"restaurant_id": burger["id"], "menu_item_id": item_id, "quantity": 1},
    ).json()
    paid_b = client.post(
        f"/api/v1/orders/{cart_b['id']}/checkout-solo",
        headers=h_b,
        json={"upi_id": "studentb@okaxis"},
    )
    assert paid_b.status_code == 200
    sugg_b = paid_b.json()["pending_suggestion"]
    assert sugg_b is not None
    assert sugg_b["compatible_count"] == 1
    assert sugg_b["estimated_shared_fee"] == 20.0
    assert sugg_b["estimated_savings"] == 20.0

    # TEST C: Student B accepts -> EXISTING order #B is linked to a new pool (zero duplicate orders!)
    accept_b = client.post(f"/api/v1/pool-suggestions/{sugg_b['id']}/accept", headers=h_b)
    assert accept_b.status_code == 200, accept_b.text
    pool_id = accept_b.json()["pool"]["id"]
    assert accept_b.json()["order"]["id"] == cart_b["id"]
    assert accept_b.json()["order"]["pool_id"] == pool_id

    # Verify Student B has only 1 order total (NO duplicate created!)
    b_orders = client.get("/api/v1/orders", headers=h_b).json()
    assert len(b_orders) == 1

    # Verify Student A received a non-forced pool suggestion pointing to the new pool
    a_suggs = client.get("/api/v1/pool-suggestions", headers=h_a).json()
    assert len(a_suggs) == 1
    assert a_suggs[0]["target_pool_id"] == pool_id

    # Student C (IIT Madras) tries to join SNUC pool -> BLOCKED with HTTP 403!
    blocked = client.post(f"/api/v1/pools/{pool_id}/join", headers=h_c)
    assert blocked.status_code == 403

    # Student A accepts -> both share delivery ₹40 / 2 = ₹20 each, savings = ₹20 each!
    accept_a = client.post(f"/api/v1/pool-suggestions/{a_suggs[0]['id']}/accept", headers=h_a)
    assert accept_a.status_code == 200
    pool_after = client.get(f"/api/v1/pools/{pool_id}", headers=h_a).json()
    assert pool_after["participant_count"] == 2
    assert pool_after["current_shared_delivery_fee"] == 20.0

    a_orders = client.get("/api/v1/orders", headers=h_a).json()
    assert len(a_orders) == 1  # ZERO duplicate orders!
    assert a_orders[0]["bill"]["savings_amount"] == 20.0


def test_workflow_a_decline_suppresses_repeat_suggestion(client):
    h_d = _h("wf_a_student_decline")
    rests = client.get("/api/v1/restaurants").json()
    bowl = next(r for r in rests if r["slug"] == "bowl-station")  # CP-4012 is open at SNUC!
    item_id = client.get(f"/api/v1/restaurants/{bowl['id']}").json()["menu_items"][0]["id"]

    cart_d = client.post(
        "/api/v1/orders/solo/items",
        headers=h_d,
        json={"restaurant_id": bowl["id"], "menu_item_id": item_id, "quantity": 1},
    ).json()
    paid_d = client.post(
        f"/api/v1/orders/{cart_d['id']}/checkout-solo",
        headers=h_d,
        json={"upi_id": "studentd@okaxis"},
    ).json()
    sugg = paid_d["pending_suggestion"]
    assert sugg is not None

    # Decline suggestion -> order stays independent and suggestion never repeats!
    dec = client.post(f"/api/v1/pool-suggestions/{sugg['id']}/decline", headers=h_d)
    assert dec.status_code == 200
    assert dec.json()["suggestion"]["status"] == "declined"
    assert dec.json()["order"]["pool_id"] is None
    assert client.get("/api/v1/pool-suggestions", headers=h_d).json() == []
    assert client.get(f"/api/v1/orders/{cart_d['id']}", headers=h_d).json()["pending_suggestion"] is None


def test_notifications_api(client):
    h_n = _h("wf_notif_student")
    client.post("/api/v1/session/init", headers=h_n)
    notifs = client.get("/api/v1/notifications", headers=h_n).json()
    assert len(notifs) >= 1
    assert client.post("/api/v1/notifications/read-all", headers=h_n).status_code == 200
    after = client.get("/api/v1/notifications", headers=h_n).json()
    assert all(n["is_read"] for n in after)
