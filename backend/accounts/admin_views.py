from rest_framework.decorators import (
    api_view,
    permission_classes,
)
from .permissions import IsAdminUserOrStaff
from rest_framework.response import Response
from rest_framework import status

from .models import CustomUser
from workers.models import WorkerProfile
from bookings.models import Booking, Review
from bookings.notification_utils import send_notification


@api_view(["GET"])
@permission_classes([IsAdminUserOrStaff])
def admin_dashboard_stats(request):
    from django.db import models
    from bookings.models import Complaint
    revenue = Booking.objects.filter(status="COMPLETED").aggregate(total=models.Sum("amount"))["total"] or 0

    return Response({
        "total_users": CustomUser.objects.count(),
        "total_customers": CustomUser.objects.filter(
            role="CUSTOMER"
        ).count(),
        "total_workers": WorkerProfile.objects.count(),
        "pending_workers": WorkerProfile.objects.filter(
            verification_status="PENDING"
        ).count(),
        "approved_workers": WorkerProfile.objects.filter(
            verification_status="APPROVED"
        ).count(),
        "rejected_workers": WorkerProfile.objects.filter(
            verification_status="REJECTED"
        ).count(),
        "total_bookings": Booking.objects.count(),
        "active_bookings": Booking.objects.filter(
            status__in=["PENDING", "ACCEPTED", "ON_THE_WAY", "IN_PROGRESS"]
        ).count(),
        "completed_bookings": Booking.objects.filter(
            status="COMPLETED"
        ).count(),
        "total_revenue": float(revenue),
        "total_complaints": Complaint.objects.count(),
        "open_complaints": Complaint.objects.filter(status="OPEN").count(),
    })


@api_view(["GET"])
@permission_classes([IsAdminUserOrStaff])
def admin_worker_list(request):

    workers = WorkerProfile.objects.select_related(
        "user"
    ).order_by("-created_at")

    status_filter = request.query_params.get("status")

    if status_filter in ["PENDING", "APPROVED", "REJECTED"]:
        workers = workers.filter(
            verification_status=status_filter
        )

    data = []

    for worker in workers:
        full_name = worker.user.get_full_name().strip()
        data.append({
            "id": worker.id,
            "user_id": worker.user_id,
            "name": full_name or worker.user.email,
            "email": worker.user.email,
            "phone": worker.user.phone,
            "service_category": worker.service_category,
            "experience_years": worker.experience_years,
            "address": worker.address,
            "verification_status": worker.verification_status,
            "is_available": worker.is_available,
        })

    return Response(data)


@api_view(["POST"])
@permission_classes([IsAdminUserOrStaff])
def verify_worker(request, worker_id):

    worker = WorkerProfile.objects.filter(
        id=worker_id
    ).first()

    if not worker:
        return Response(
            {"error": "Worker not found."},
            status=status.HTTP_404_NOT_FOUND
        )

    action = str(
        request.data.get("action")
        or request.data.get("verification_status")
        or ""
    ).strip().upper()

    if action not in ["APPROVED", "REJECTED"]:
        return Response(
            {"error": "Action must be APPROVED or REJECTED."},
            status=status.HTTP_400_BAD_REQUEST
        )

    worker.verification_status = action

    # A newly approved or rejected worker starts offline.
    worker.is_available = False

    worker.save(update_fields=[
        "verification_status",
        "is_available",
        "updated_at",
    ])

    send_notification(
        recipient=worker.user,
        title=f"Worker account {action.lower()}",
        message=f"Your worker registration has been {action.lower()} by the administrator."
    )

    return Response({
        "message": f"Worker {action.lower()} successfully.",
        "worker_id": worker.id,
        "verification_status": worker.verification_status,
    })


@api_view(["GET"])
@permission_classes([IsAdminUserOrStaff])
def admin_user_list(request):

    users = CustomUser.objects.all().order_by("-date_joined")

    data = [{
        "id": user.id,
        "name": user.get_full_name().strip() or user.email,
        "email": user.email,
        "phone": user.phone,
        "role": user.role,
        "is_active": user.is_active,
        "date_joined": user.date_joined,
    } for user in users]

    return Response(data)


@api_view(["POST"])
@permission_classes([IsAdminUserOrStaff])
def toggle_user_status(request, user_id):

    user = CustomUser.objects.filter(
        id=user_id,
        is_superuser=False
    ).first()

    if not user:
        return Response(
            {"error": "User not found."},
            status=status.HTTP_404_NOT_FOUND
        )

    is_active = request.data.get("is_active")

    if not isinstance(is_active, bool):
        return Response(
            {"error": "is_active must be true or false."},
            status=status.HTTP_400_BAD_REQUEST
        )

    user.is_active = is_active
    user.save(update_fields=["is_active"])

    # Deactivated workers must not remain available.
    if user.role == "WORKER":
        WorkerProfile.objects.filter(user=user).update(
            is_available=False
        )

    return Response({
        "message": "User status updated.",
        "is_active": user.is_active,
    })


@api_view(["GET"])
@permission_classes([IsAdminUserOrStaff])
def admin_reviews_list(request):
    reviews = Review.objects.select_related(
        "customer", "worker__user", "booking"
    ).order_by("-created_at")

    data = [{
        "id": r.id,
        "booking_id": r.booking_id,
        "customer": r.customer.get_full_name() or r.customer.email,
        "customer_email": r.customer.email,
        "worker": r.worker.user.get_full_name() or r.worker.user.email,
        "worker_email": r.worker.user.email,
        "service_category": r.booking.service_category,
        "rating": r.rating,
        "comment": r.comment,
        "created_at": r.created_at,
    } for r in reviews]

    return Response(data)


@api_view(["GET"])
@permission_classes([IsAdminUserOrStaff])
def admin_complaints_list(request):
    from bookings.models import Complaint
    from bookings.serializers import ComplaintSerializer
    complaints = Complaint.objects.select_related("customer", "worker__user", "booking").order_by("-created_at")
    return Response(ComplaintSerializer(complaints, many=True).data)