
import math
import time
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone

from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from accounts.permissions import IsAdminUserOrStaff
from rest_framework.response import Response
from rest_framework import status

from workers.models import WorkerProfile
from .models import Booking, Complaint
from .serializers import BookingSerializer, ComplaintSerializer
from .notification_utils import send_notification
from .booking_utils import (
    worker_has_active_booking,
    restore_worker_availability,
)


# --------------------------------------------------
# CREATE BOOKING - CUSTOMER
# --------------------------------------------------

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def create_booking(request):

    if request.user.role != "CUSTOMER":
        return Response(
            {"error": "Only customers can create bookings."},
            status=status.HTTP_403_FORBIDDEN
        )

    required_fields = [
        "worker_id",
        "service_category",
        "description",
        "service_address",
        "customer_latitude",
        "customer_longitude",
    ]

    for field in required_fields:
        if field not in request.data:
            return Response(
                {"error": f"{field} is required."},
                status=status.HTTP_400_BAD_REQUEST
            )

    try:
        worker_id = int(request.data["worker_id"])
        latitude = float(request.data["customer_latitude"])
        longitude = float(request.data["customer_longitude"])
    except (TypeError, ValueError):
        return Response(
            {"error": "Invalid worker ID or GPS coordinates."},
            status=status.HTTP_400_BAD_REQUEST
        )

    if not (-90 <= latitude <= 90):
        return Response(
            {"error": "Invalid latitude."},
            status=status.HTTP_400_BAD_REQUEST
        )

    if not (-180 <= longitude <= 180):
        return Response(
            {"error": "Invalid longitude."},
            status=status.HTTP_400_BAD_REQUEST
        )

    service_category = str(
        request.data["service_category"]
    ).strip()

    description = str(
        request.data["description"]
    ).strip()

    service_address = str(
        request.data["service_address"]
    ).strip()

    if not service_category or not description or not service_address:
        return Response(
            {"error": "Service, description and address cannot be empty."},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        with transaction.atomic():

            worker = get_object_or_404(
                WorkerProfile.objects.select_for_update().select_related("user"),
                id=worker_id
            )

            if worker.user_id == request.user.id:
                return Response(
                    {"error": "You cannot book yourself."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if not worker.user.is_active:
                return Response(
                    {"error": "Worker account is inactive."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if worker.verification_status != "APPROVED":
                return Response(
                    {"error": "Worker is not approved."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if not worker.is_available:
                return Response(
                    {"error": "Worker is currently unavailable."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if worker_has_active_booking(worker):
                return Response(
                    {"error": "Worker already has an active booking."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            # Verify that requested service category is offered by worker
            worker_services = [s.strip().casefold() for s in worker.service_category.split(",") if s.strip()]
            req_service = service_category.strip().casefold()
            matches_service = (
                req_service in worker_services
                or req_service in worker.service_category.strip().casefold()
                or any(req_service in s or s in req_service for s in worker_services)
            )
            if not matches_service:
                return Response(
                    {"error": f"Worker does not provide '{service_category}'."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            # Strictly enforce 30 km local area boundary for bookings
            if worker.latitude is not None and worker.longitude is not None:
                worker_distance = _haversine(latitude, longitude, worker.latitude, worker.longitude)
                if worker_distance is not None and worker_distance > 30.0:
                    return Response(
                        {
                            "error": (
                                f"This worker is {worker_distance:.1f} km away, which exceeds our "
                                "30 km local service boundary. WorkMate only operates within a "
                                "30 km local neighborhood radius."
                            )
                        },
                        status=status.HTTP_400_BAD_REQUEST
                    )

            payment_method = str(request.data.get("payment_method", "CASH")).upper()
            if payment_method not in ["CASH", "ONLINE"]:
                payment_method = "CASH"

            try:
                rate = float(worker.hourly_rate) if hasattr(worker, 'hourly_rate') and worker.hourly_rate else 299.00
                hours = float(request.data.get("hours", 1))
                if hours < 1:
                    hours = 1
                amount = float(request.data.get("amount") or (rate * hours))
            except (TypeError, ValueError):
                amount = 299.00

            transaction_id = str(request.data.get("transaction_id", "")).strip()
            payment_status = "PAID" if (payment_method == "ONLINE" and transaction_id) else "PENDING"
            paid_at = timezone.now() if payment_status == "PAID" else None

            booking = Booking.objects.create(
                customer=request.user,
                worker=worker,
                service_category=service_category,
                description=description,
                service_address=service_address,
                customer_latitude=latitude,
                customer_longitude=longitude,
                status="PENDING",
                payment_method=payment_method,
                payment_status=payment_status,
                amount=amount,
                transaction_id=transaction_id,
                paid_at=paid_at,
            )

            # Temporarily take worker offline.
            worker.is_available = False
            worker.save(
                update_fields=["is_available", "updated_at"]
            )

            send_notification(
                recipient=worker.user,
                title="New booking request",
                message=(
                    f"You received a new {service_category} "
                    "booking request."
                ),
                booking=booking
            )

        return Response(
            {
                "message": "Booking request sent successfully.",
                "booking": BookingSerializer(booking).data
            },
            status=status.HTTP_201_CREATED
        )

    except WorkerProfile.DoesNotExist:
        return Response(
            {"error": "Worker not found."},
            status=status.HTTP_404_NOT_FOUND
        )


# --------------------------------------------------
# CUSTOMER / WORKER - MY BOOKINGS
# --------------------------------------------------

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def my_bookings(request):

    if request.user.role == "CUSTOMER":

        bookings = Booking.objects.filter(
            customer=request.user
        ).select_related(
            "customer",
            "worker__user"
        )

    elif request.user.role == "WORKER":

        try:
            profile = WorkerProfile.objects.get(
                user=request.user
            )
        except WorkerProfile.DoesNotExist:
            return Response(
                {"error": "Worker profile not found."},
                status=status.HTTP_404_NOT_FOUND
            )

        bookings = Booking.objects.filter(
            worker=profile
        ).select_related(
            "customer",
            "worker__user"
        )

    elif request.user.is_staff or request.user.is_superuser or str(request.user.role).upper() == "ADMIN":

        bookings = Booking.objects.all().select_related(
            "customer",
            "worker__user"
        )

    else:
        return Response(
            {"error": "Invalid user role."},
            status=status.HTTP_403_FORBIDDEN
        )

    serializer = BookingSerializer(
        bookings.order_by("-created_at"),
        many=True
    )

    return Response(serializer.data)


# --------------------------------------------------
# WORKER - ACCEPT OR REJECT BOOKING
# --------------------------------------------------

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def respond_booking(request, booking_id):

    if request.user.role != "WORKER":
        return Response(
            {"error": "Only workers can respond to bookings."},
            status=status.HTTP_403_FORBIDDEN
        )

    action = str(request.data.get("action", "")).upper()

    if action not in ["ACCEPT", "REJECT"]:
        return Response(
            {"error": "Action must be ACCEPT or REJECT."},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        with transaction.atomic():

            profile = get_object_or_404(
                WorkerProfile.objects.select_for_update(),
                user=request.user
            )

            booking = get_object_or_404(
                Booking.objects.select_for_update().select_related(
                    "customer",
                    "worker__user"
                ),
                id=booking_id,
                worker=profile
            )

            if profile.verification_status != "APPROVED":
                return Response(
                    {"error": "Your account is not approved."},
                    status=status.HTTP_403_FORBIDDEN
                )

            if booking.status != "PENDING":
                return Response(
                    {"error": "This booking is no longer pending."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if action == "ACCEPT":

                if not request.user.is_active:
                    return Response(
                        {"error": "Your account is inactive."},
                        status=status.HTTP_403_FORBIDDEN
                    )

                if worker_has_active_booking(profile, exclude_booking_id=booking.id, include_pending=False):
                    return Response(
                        {"error": "You already have an active booking."},
                        status=status.HTTP_400_BAD_REQUEST
                    )

                booking.status = "ACCEPTED"
                booking.save(
                    update_fields=["status", "updated_at"]
                )

                send_notification(
                    recipient=booking.customer,
                    title="Booking accepted",
                    message="Your worker has accepted your booking.",
                    booking=booking
                )

            else:

                booking.status = "REJECTED"
                booking.save(
                    update_fields=["status", "updated_at"]
                )

                restore_worker_availability(profile)

                send_notification(
                    recipient=booking.customer,
                    title="Booking rejected",
                    message="Your worker rejected the booking request.",
                    booking=booking
                )

        return Response({
            "message": (
                "Booking accepted successfully."
                if action == "ACCEPT"
                else "Booking rejected successfully."
            ),
            "booking": BookingSerializer(booking).data
        })

    except WorkerProfile.DoesNotExist:
        return Response(
            {"error": "Worker profile not found."},
            status=status.HTTP_404_NOT_FOUND
        )


# --------------------------------------------------
# WORKER - START JOURNEY (ON THE WAY)
# --------------------------------------------------

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def start_journey_booking(request, booking_id):

    if request.user.role != "WORKER":
        return Response(
            {"error": "Only workers can update journey status."},
            status=status.HTTP_403_FORBIDDEN
        )

    try:
        with transaction.atomic():
            profile = get_object_or_404(
                WorkerProfile.objects.select_for_update(),
                user=request.user
            )

            booking = get_object_or_404(
                Booking.objects.select_for_update().select_related(
                    "customer",
                    "worker__user"
                ),
                id=booking_id,
                worker=profile
            )

            if profile.verification_status != "APPROVED":
                return Response(
                    {"error": "Your account is not approved."},
                    status=status.HTTP_403_FORBIDDEN
                )

            if booking.status != "ACCEPTED":
                return Response(
                    {"error": "Only accepted bookings can transition to on the way."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            booking.status = "ON_THE_WAY"
            booking.save(update_fields=["status", "updated_at"])

            send_notification(
                recipient=booking.customer,
                title="Worker is on the way!",
                message=(
                    f"{booking.worker.user.get_full_name() or 'Your worker'} is now on the way "
                    f"to your location. You can track them live on your dashboard map."
                ),
                booking=booking
            )

        return Response({
            "message": "Status updated to On the Way.",
            "booking": BookingSerializer(booking).data
        })

    except WorkerProfile.DoesNotExist:
        return Response(
            {"error": "Worker profile not found."},
            status=status.HTTP_404_NOT_FOUND
        )


# --------------------------------------------------
# WORKER - START JOB
# --------------------------------------------------

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def start_booking(request, booking_id):

    if request.user.role != "WORKER":
        return Response(
            {"error": "Only workers can start jobs."},
            status=status.HTTP_403_FORBIDDEN
        )

    try:
        with transaction.atomic():

            profile = get_object_or_404(
                WorkerProfile.objects.select_for_update(),
                user=request.user
            )

            booking = get_object_or_404(
                Booking.objects.select_for_update().select_related(
                    "customer",
                    "worker__user"
                ),
                id=booking_id,
                worker=profile
            )

            if profile.verification_status != "APPROVED":
                return Response(
                    {"error": "Your account is not approved."},
                    status=status.HTTP_403_FORBIDDEN
                )

            if booking.status not in ["ACCEPTED", "ON_THE_WAY"]:
                return Response(
                    {"error": "Only accepted or on-the-way bookings can be started."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            booking.status = "IN_PROGRESS"
            booking.save(
                update_fields=["status", "updated_at"]
            )

            send_notification(
                recipient=booking.customer,
                title="Worker started the job",
                message="Your worker has started your service.",
                booking=booking
            )

        return Response({
            "message": "Job started successfully.",
            "booking": BookingSerializer(booking).data
        })

    except WorkerProfile.DoesNotExist:
        return Response(
            {"error": "Worker profile not found."},
            status=status.HTTP_404_NOT_FOUND
        )


# --------------------------------------------------
# WORKER - COMPLETE JOB
# --------------------------------------------------

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def complete_booking(request, booking_id):

    if request.user.role != "WORKER":
        return Response(
            {"error": "Only workers can complete jobs."},
            status=status.HTTP_403_FORBIDDEN
        )

    try:
        with transaction.atomic():

            profile = get_object_or_404(
                WorkerProfile.objects.select_for_update(),
                user=request.user
            )

            booking = get_object_or_404(
                Booking.objects.select_for_update().select_related(
                    "customer",
                    "worker__user"
                ),
                id=booking_id,
                worker=profile
            )

            if profile.verification_status != "APPROVED":
                return Response(
                    {"error": "Your account is not approved."},
                    status=status.HTTP_403_FORBIDDEN
                )

            if booking.status != "IN_PROGRESS":
                return Response(
                    {"error": "Only in-progress jobs can be completed."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            booking.status = "COMPLETED"
            update_fields = ["status", "updated_at"]

            # If worker marks cash collected at completion
            if request.data.get("cash_collected") or request.data.get("payment_received"):
                booking.payment_status = "PAID"
                booking.paid_at = timezone.now()
                update_fields.extend(["payment_status", "paid_at"])

            booking.save(update_fields=update_fields)

            # Worker remains offline until manually enabled.
            profile.is_available = False
            profile.save(
                update_fields=["is_available", "updated_at"]
            )

            send_notification(
                recipient=booking.customer,
                title="Job completed",
                message=(
                    "Your worker has completed the service. "
                    "You can now submit a review."
                ),
                booking=booking
            )

        return Response({
            "message": "Job completed successfully.",
            "booking": BookingSerializer(booking).data
        })

    except WorkerProfile.DoesNotExist:
        return Response(
            {"error": "Worker profile not found."},
            status=status.HTTP_404_NOT_FOUND
        )


# --------------------------------------------------
# CUSTOMER - CANCEL BOOKING
# --------------------------------------------------

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def cancel_booking(request, booking_id):
    is_customer = (request.user.role == "CUSTOMER")
    is_worker = (request.user.role == "WORKER")
    is_admin = (request.user.role == "ADMIN" or request.user.is_staff)

    if not (is_customer or is_worker or is_admin):
        return Response(
            {"error": "You do not have permission to cancel bookings."},
            status=status.HTTP_403_FORBIDDEN
        )

    try:
        with transaction.atomic():
            qs = Booking.objects.select_for_update().select_related(
                "customer",
                "worker__user"
            )
            if is_customer:
                booking = get_object_or_404(qs, id=booking_id, customer=request.user)
            elif is_worker:
                booking = get_object_or_404(qs, id=booking_id, worker__user=request.user)
            else:
                booking = get_object_or_404(qs, id=booking_id)

            if booking.status in ["IN_PROGRESS", "COMPLETED"]:
                return Response(
                    {
                        "error": (
                            "Cannot cancel this booking because the worker has already started the work."
                            if booking.status == "IN_PROGRESS"
                            else "Cannot cancel a completed booking."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            if booking.status not in ["PENDING", "ACCEPTED", "ON_THE_WAY"]:
                return Response(
                    {
                        "error": "This booking cannot be cancelled in its current state."
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            booking.status = "CANCELLED"
            booking.save(
                update_fields=["status", "updated_at"]
            )

            restore_worker_availability(booking.worker)

            if is_worker:
                send_notification(
                    recipient=booking.customer,
                    title="Booking cancelled by worker",
                    message=f"The assigned worker cancelled booking for {booking.service_category}.",
                    booking=booking
                )
            else:
                send_notification(
                    recipient=booking.worker.user,
                    title="Booking cancelled",
                    message="The customer cancelled the booking.",
                    booking=booking
                )

        return Response({
            "message": "Booking cancelled successfully.",
            "booking": BookingSerializer(booking).data
        })

    except WorkerProfile.DoesNotExist:
        return Response(
            {"error": "Worker profile not found."},
            status=status.HTTP_404_NOT_FOUND
        )


# --------------------------------------------------
# PAYMENT GATEWAY - PAY FOR BOOKING
# --------------------------------------------------

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def pay_booking(request, booking_id):
    booking = get_object_or_404(
        Booking.objects.select_related("customer", "worker__user"),
        id=booking_id
    )

    if (
        request.user != booking.customer
        and request.user != booking.worker.user
        and not request.user.is_staff
        and str(request.user.role).upper() != "ADMIN"
    ):
        return Response(
            {"error": "You do not have permission to pay for this booking."},
            status=status.HTTP_403_FORBIDDEN
        )

    method = str(request.data.get("payment_method", "ONLINE")).upper()
    if method not in ["ONLINE", "CASH"]:
        method = "ONLINE"

    txn_id = request.data.get("transaction_id") or f"TXN_{int(time.time()*1000)}"

    booking.payment_method = method
    booking.payment_status = "PAID"
    booking.transaction_id = txn_id
    booking.paid_at = timezone.now()
    booking.save(update_fields=["payment_method", "payment_status", "transaction_id", "paid_at", "updated_at"])

    recipient = booking.worker.user if request.user == booking.customer else booking.customer
    send_notification(
        recipient=recipient,
        title="Payment received",
        message=f"Payment of ₹{booking.amount} ({method}) confirmed for Booking #{booking.id}.",
        booking=booking
    )

    return Response({
        "message": "Payment completed successfully.",
        "booking": BookingSerializer(booking).data
    })


# --------------------------------------------------
# LIVE TRACKING OF WORKER (COORDINATES & DISTANCE)
# --------------------------------------------------

def _haversine(lat1, lon1, lat2, lon2):
    try:
        r = 6371
        dlat = math.radians(float(lat2) - float(lat1))
        dlon = math.radians(float(lon2) - float(lon1))
        a = (
            math.sin(dlat / 2) ** 2
            + math.cos(math.radians(float(lat1)))
            * math.cos(math.radians(float(lat2)))
            * math.sin(dlon / 2) ** 2
        )
        c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
        return round(r * c, 2)
    except Exception:
        return None


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def track_booking(request, booking_id):
    booking = get_object_or_404(
        Booking.objects.select_related("customer", "worker__user"),
        id=booking_id
    )

    if (
        request.user != booking.customer
        and request.user != booking.worker.user
        and not request.user.is_staff
        and str(request.user.role).upper() != "ADMIN"
    ):
        return Response(
            {"error": "You do not have permission to track this booking."},
            status=status.HTTP_403_FORBIDDEN
        )

    w_lat = float(booking.worker.latitude) if booking.worker.latitude is not None else None
    w_lon = float(booking.worker.longitude) if booking.worker.longitude is not None else None
    c_lat = float(booking.customer_latitude) if booking.customer_latitude is not None else None
    c_lon = float(booking.customer_longitude) if booking.customer_longitude is not None else None

    dist = None
    eta_mins = None
    if w_lat is not None and w_lon is not None and c_lat is not None and c_lon is not None:
        dist = _haversine(w_lat, w_lon, c_lat, c_lon)
        if dist is not None:
            # Assume average urban speed of 25 km/h
            eta_mins = max(1, round((dist / 25) * 60))

    return Response({
        "booking_id": booking.id,
        "status": booking.status,
        "payment_method": booking.payment_method,
        "payment_status": booking.payment_status,
        "amount": float(booking.amount),
        "service_category": booking.service_category,
        "service_address": booking.service_address,
        "customer": {
            "name": booking.customer.get_full_name() or booking.customer.email,
            "phone": booking.customer.phone,
            "latitude": c_lat,
            "longitude": c_lon,
        },
        "worker": {
            "id": booking.worker.id,
            "name": booking.worker.user.get_full_name() or booking.worker.user.email,
            "phone": booking.worker.user.phone,
            "latitude": w_lat,
            "longitude": w_lon,
            "is_available": booking.worker.is_available,
        },
        "distance_km": dist,
        "eta_minutes": eta_mins,
        "updated_at": booking.updated_at,
    })


# --------------------------------------------------
# COMPLAINTS MANAGEMENT
# --------------------------------------------------

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def create_complaint(request, booking_id):
    if request.user.role != "CUSTOMER":
        return Response(
            {"error": "Only customers can submit complaints."},
            status=status.HTTP_403_FORBIDDEN
        )

    booking = get_object_or_404(Booking, id=booking_id, customer=request.user)

    subject = str(request.data.get("subject", "")).strip()
    description = str(request.data.get("description", "")).strip()

    if not subject or not description:
        return Response(
            {"error": "Subject and description are required."},
            status=status.HTTP_400_BAD_REQUEST
        )

    complaint = Complaint.objects.create(
        booking=booking,
        customer=request.user,
        worker=booking.worker,
        subject=subject,
        description=description,
        status="OPEN"
    )

    return Response(
        ComplaintSerializer(complaint).data,
        status=status.HTTP_201_CREATED
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def list_complaints(request):
    if request.user.role == "CUSTOMER":
        complaints = Complaint.objects.filter(customer=request.user).select_related("customer", "worker__user", "booking")
    elif request.user.role == "WORKER":
        try:
            worker = WorkerProfile.objects.get(user=request.user)
            complaints = Complaint.objects.filter(worker=worker).select_related("customer", "worker__user", "booking")
        except WorkerProfile.DoesNotExist:
            complaints = Complaint.objects.none()
    elif request.user.is_staff or request.user.is_superuser or str(request.user.role).upper() == "ADMIN":
        complaints = Complaint.objects.all().select_related("customer", "worker__user", "booking")
    else:
        return Response({"error": "Forbidden."}, status=status.HTTP_403_FORBIDDEN)

    return Response(ComplaintSerializer(complaints, many=True).data)


@api_view(["POST", "PATCH"])
@permission_classes([IsAdminUserOrStaff])
def resolve_complaint(request, complaint_id):
    complaint = get_object_or_404(Complaint, id=complaint_id)

    action = str(request.data.get("status", "RESOLVED")).upper()
    if action not in ["OPEN", "IN_REVIEW", "RESOLVED", "DISMISSED"]:
        action = "RESOLVED"

    complaint.status = action
    complaint.admin_notes = request.data.get("admin_notes", complaint.admin_notes)
    if action in ["RESOLVED", "DISMISSED"]:
        complaint.resolved_at = timezone.now()
    complaint.save()

    send_notification(
        recipient=complaint.customer,
        title=f"Complaint #{complaint.id} {action.lower()}",
        message=f"Your complaint regarding Booking #{complaint.booking_id} has been marked as {action.lower()} by admin."
    )

    return Response(ComplaintSerializer(complaint).data)
