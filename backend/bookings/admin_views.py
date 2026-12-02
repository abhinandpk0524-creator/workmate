from rest_framework.decorators import (
    api_view,
    permission_classes,
)
from accounts.permissions import IsAdminUserOrStaff
from rest_framework.response import Response
from rest_framework import status

from .models import Booking
from .notification_utils import send_notification


@api_view(["GET"])
@permission_classes([IsAdminUserOrStaff])
def admin_booking_list(request):

    bookings = Booking.objects.select_related(
        "customer",
        "worker__user"
    ).order_by("-created_at")

    booking_status = request.query_params.get("status")

    if booking_status:
        bookings = bookings.filter(status=booking_status.upper())

    data = []

    for booking in bookings:
        data.append({
            "id": booking.id,
            "customer": booking.customer.get_full_name()
            or booking.customer.email,
            "customer_email": booking.customer.email,
            "worker": booking.worker.user.get_full_name()
            or booking.worker.user.email,
            "worker_email": booking.worker.user.email,
            "service_category": booking.service_category,
            "service_address": booking.service_address,
            "description": booking.description,
            "status": booking.status,
            "created_at": booking.created_at,
        })

    return Response(data)


@api_view(["POST"])
@permission_classes([IsAdminUserOrStaff])
def admin_cancel_booking(request, booking_id):

    booking = Booking.objects.select_related(
        "customer",
        "worker__user"
    ).filter(id=booking_id).first()

    if not booking:
        return Response(
            {"error": "Booking not found."},
            status=status.HTTP_404_NOT_FOUND
        )

    if booking.status not in ["PENDING", "ACCEPTED", "IN_PROGRESS"]:
        return Response(
            {"error": "Only pending, accepted or in-progress bookings can be cancelled."},
            status=status.HTTP_400_BAD_REQUEST
        )

    booking.status = "CANCELLED"
    booking.save(update_fields=["status", "updated_at"])

    # Keep the worker offline after an admin cancellation.
    booking.worker.is_available = False
    booking.worker.save(update_fields=["is_available", "updated_at"])

    send_notification(
        recipient=booking.customer,
        title="Booking cancelled",
        message=f"Your booking #{booking.id} was cancelled by the administrator.",
        booking=booking
    )

    send_notification(
        recipient=booking.worker.user,
        title="Booking cancelled",
        message=f"Booking #{booking.id} was cancelled by the administrator.",
        booking=booking
    )

    return Response({
        "message": "Booking cancelled successfully."
    })