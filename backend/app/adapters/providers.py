from abc import ABC, abstractmethod
from dataclasses import dataclass
import secrets
from typing import Any


@dataclass
class PaymentGatewayResult:
    success: bool
    transaction_ref: str
    provider: str
    is_simulated: bool
    message: str


class RestaurantCatalogAdapter(ABC):
    """Adapter contract for future external restaurant ordering APIs (never scraping)."""

    @abstractmethod
    def provider_name(self) -> str: ...

    @abstractmethod
    def sync_status(self) -> dict[str, Any]: ...


class PaymentGatewayAdapter(ABC):
    """Adapter contract for future Razorpay/UPI/Stripe payment gateway integration."""

    @abstractmethod
    def charge_upi(self, upi_id: str, amount: float, simulate_failure: bool = False) -> PaymentGatewayResult: ...


class DeliveryTrackingAdapter(ABC):
    """Adapter contract for future live courier GPS & webhook integration."""

    @abstractmethod
    def provider_name(self) -> str: ...


class NotificationDispatchAdapter(ABC):
    """Adapter contract for future FCM push notifications and SMS OTP alerts."""

    @abstractmethod
    def dispatch(self, recipient_id: int, title: str, message: str) -> dict[str, Any]: ...


class SimulatedRestaurantCatalogAdapter(RestaurantCatalogAdapter):
    def provider_name(self) -> str:
        return "local_sample_catalog"

    def sync_status(self) -> dict[str, Any]:
        return {"provider": self.provider_name(), "live_external_api": False}


class SimulatedPaymentGatewayAdapter(PaymentGatewayAdapter):
    def charge_upi(self, upi_id: str, amount: float, simulate_failure: bool = False) -> PaymentGatewayResult:
        if simulate_failure:
            return PaymentGatewayResult(
                success=False,
                transaction_ref="",
                provider="simulated_upi_sandbox",
                is_simulated=True,
                message="Simulated UPI payment declined by bank sandbox.",
            )
        return PaymentGatewayResult(
            success=True,
            transaction_ref=f"TXN-SIM-{secrets.token_hex(4).upper()}",
            provider="simulated_upi_sandbox",
            is_simulated=True,
            message=f"Simulated UPI charge of ₹{amount:.2f} approved for {upi_id}.",
        )


class SimulatedDeliveryTrackingAdapter(DeliveryTrackingAdapter):
    def provider_name(self) -> str:
        return "local_stage_simulator"


class SimulatedNotificationAdapter(NotificationDispatchAdapter):
    def dispatch(self, recipient_id: int, title: str, message: str) -> dict[str, Any]:
        return {"channel": "in_app_db", "recipient_id": recipient_id, "title": title, "delivered": True}
