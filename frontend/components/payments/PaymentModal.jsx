/* Checkout opened from a price card (/pricing and the dashboard plans tab). */
import CheckoutWindow from "./CheckoutWindow";

export default function PaymentModal({ isOpen, onClose, currency = "USD", initialPlan = "yearly", loginRedirect = "/pricing" }) {
  return <CheckoutWindow open={isOpen} onClose={onClose} currency={currency} initialPlan={initialPlan} loginRedirect={loginRedirect} title="Choose how to pay" />;
}
