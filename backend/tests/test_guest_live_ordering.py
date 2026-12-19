def _guest_headers(guest_id: str) -> dict:
    return {"X-Guest-ID": guest_id}


def test_guest_identity_creation_persistence_and_rename(client):
    g1_h = _guest_headers("guest_alpha_1001")
    g2_h = _guest_headers("guest_beta_2002")

    s1 = client.post("/api/v1/session/init", headers=g1_h)
    assert s1.status_code == 200, s1.text
    d1 = s1.json()
    assert d1["session_id"] == "guest_alpha_1001"
    assert d1["full_name"] == "Participant 01"

    # Re-calling with same session ID returns the exact same DB participant without creating duplicates
    s1_again = client.post("/api/v1/session/init", headers=g1_h)
    assert s1_again.status_code == 200
    assert s1_again.json()["id"] == d1["id"]

    # Second distinct session ID gets Student 02
    s2 = client.post("/api/v1/session/init", headers=g2_h)
    assert s2.status_code == 200
    d2 = s2.json()
    assert d2["id"] != d1["id"]
    assert d2["session_id"] == "guest_beta_2002"
    assert d2["full_name"] == "Participant 02"

    # Guest can rename display name
    renamed = client.put("/api/v1/students/me", headers=g1_h, json={"full_name": "Kiran Rao"})
    assert renamed.status_code == 200
    assert renamed.json()["full_name"] == "Kiran Rao"


def test_multi_guest_group_ordering_live_counts_isolation_and_close(client):
    g1_h = _guest_headers("guest_one_aaaa1111")
    g2_h = _guest_headers("guest_two_bbbb2222")
    g3_h = _guest_headers("guest_three_cccc3333")
    g4_h = _guest_headers("guest_four_dddd4444")

    # Baseline live summary from DB
    base = client.get("/api/v1/live/summary").json()
    base_students = base["total_students_ordering"]
    base_pools = base["active_pools_count"]
    base_slots = base["total_available_slots"]

    rest = client.get("/api/v1/restaurants").json()[0]
    menu_items = client.get(f"/api/v1/restaurants/{rest['id']}").json()["menu_items"]
    item1, item2 = menu_items[0], menu_items[1]

    # Guest 1 creates a pool (capacity 4)
    created = client.post(
        "/api/v1/pools",
        headers=g1_h,
        json={
            "restaurant_id": rest["id"],
            "title": "Multi Guest Live Pool",
            "min_participants": 2,
            "max_capacity": 4,
            "window_minutes": 20,
        },
    )
    assert created.status_code == 201, created.text
    pool = created.json()
    pool_id = pool["id"]
    assert pool["participant_count"] == 1
    assert pool["spots_left"] == 3

    # Duplicate join by same guest rejected (409 Conflict)
    dup_join = client.post(f"/api/v1/pools/{pool_id}/join", headers=g1_h)
    assert dup_join.status_code == 409

    after_create = client.get("/api/v1/live/summary").json()
    assert after_create["active_pools_count"] == base_pools + 1
    assert after_create["total_students_ordering"] == base_students + 1
    assert after_create["total_available_slots"] == base_slots + 3

    # Guest 2 & Guest 3 join -> count goes 1 -> 2 -> 3
    j2 = client.post(f"/api/v1/pools/{pool_id}/join", headers=g2_h)
    assert j2.status_code == 200
    assert j2.json()["participant_count"] == 2
    assert j2.json()["spots_left"] == 2

    j3 = client.post(f"/api/v1/pools/{pool_id}/join", headers=g3_h)
    assert j3.status_code == 200
    assert j3.json()["participant_count"] == 3
    assert j3.json()["spots_left"] == 1

    after_joins = client.get("/api/v1/live/summary").json()
    assert after_joins["total_students_ordering"] == base_students + 3
    assert after_joins["total_available_slots"] == base_slots + 1

    # Each guest maintains an independent cart & bill
    o1 = client.post(
        f"/api/v1/pools/{pool_id}/my-cart/items",
        headers=g1_h,
        json={"menu_item_id": item1["id"], "quantity": 1},
    ).json()
    o2 = client.post(
        f"/api/v1/pools/{pool_id}/my-cart/items",
        headers=g2_h,
        json={"menu_item_id": item2["id"], "quantity": 2},
    ).json()
    assert o1["id"] != o2["id"]
    assert o1["bill"]["food_subtotal"] == item1["price"]
    assert o2["bill"]["food_subtotal"] == item2["price"] * 2

    # Guest 2 cannot modify Guest 1's cart (403)
    o1_item_id = o1["items"][0]["id"]
    tamper = client.patch(
        f"/api/v1/orders/{o1['id']}/items/{o1_item_id}",
        headers=g2_h,
        json={"quantity": 5},
    )
    assert tamper.status_code == 403

    # Aggregate order value includes Guest 1 + Guest 2 orders
    after_carts = client.get("/api/v1/live/summary").json()
    assert after_carts["aggregate_order_value"] > after_joins["aggregate_order_value"]

    # Guest 2 cancels order -> live counts and totals decrease cleanly
    cancel_resp = client.post(f"/api/v1/orders/{o2['id']}/cancel", headers=g2_h)
    assert cancel_resp.status_code == 200
    assert cancel_resp.json()["status"] == "cancelled"

    after_cancel = client.get("/api/v1/live/summary").json()
    assert after_cancel["total_students_ordering"] == base_students + 2
    assert after_cancel["aggregate_order_value"] < after_carts["aggregate_order_value"]

    # Guest 3 leaves pool -> count decreases from 2 to 1
    left = client.post(f"/api/v1/pools/{pool_id}/leave", headers=g3_h)
    assert left.status_code == 200
    assert left.json()["remaining_participants"] == 1

    # Creator closes pool -> Guest 4 cannot join closed pool
    closed = client.post(f"/api/v1/pools/{pool_id}/close", headers=g1_h)
    assert closed.status_code == 200
    assert closed.json()["status"] == "locked"

    join_closed = client.post(f"/api/v1/pools/{pool_id}/join", headers=g4_h)
    assert join_closed.status_code == 400
    assert "locked" in join_closed.json()["detail"].lower()


def test_websocket_live_snapshot_and_broadcast(client):
    with client.websocket_connect("/api/v1/ws/live") as ws:
        snap = ws.receive_json()
        assert snap["event"] == "live_snapshot"
        assert "total_students_ordering" in snap["summary"]
        assert "active_pools_count" in snap["summary"]

        ws.send_text("ping")
        pong = ws.receive_json()
        assert pong == {"event": "pong"}
