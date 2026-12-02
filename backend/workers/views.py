
import math

from django.db import transaction, models
from django.shortcuts import get_object_or_404

from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status

from .models import WorkerProfile
from .serializers import WorkerProfileSerializer

from bookings.booking_utils import worker_has_active_booking


# --------------------------------------------------
# DISTANCE CALCULATION - HAVERSINE FORMULA
# --------------------------------------------------

def calculate_distance(lat1, lon1, lat2, lon2):

    earth_radius = 6371

    lat1 = math.radians(float(lat1))
    lon1 = math.radians(float(lon1))
    lat2 = math.radians(float(lat2))
    lon2 = math.radians(float(lon2))

    dlat = lat2 - lat1
    dlon = lon2 - lon1

    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(lat1)
        * math.cos(lat2)
        * math.sin(dlon / 2) ** 2
    )

    c = 2 * math.atan2(
        math.sqrt(a),
        math.sqrt(1 - a)
    )

    return earth_radius * c


# --------------------------------------------------
# WORKER - VIEW OWN PROFILE
# --------------------------------------------------

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def my_worker_profile(request):

    if request.user.role != "WORKER":
        return Response(
            {"error": "Worker access only."},
            status=status.HTTP_403_FORBIDDEN
        )

    try:
        profile = WorkerProfile.objects.select_related(
            "user"
        ).get(user=request.user)

    except WorkerProfile.DoesNotExist:
        return Response(
            {"error": "Worker profile not found."},
            status=status.HTTP_404_NOT_FOUND
        )

    serializer = WorkerProfileSerializer(profile)

    return Response(serializer.data)


# --------------------------------------------------
# WORKER - UPDATE GPS LOCATION
# --------------------------------------------------

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def update_location(request):

    if request.user.role != "WORKER":
        return Response(
            {"error": "Only workers can update their location."},
            status=status.HTTP_403_FORBIDDEN
        )

    try:
        latitude = float(request.data.get("latitude"))
        longitude = float(request.data.get("longitude"))

    except (TypeError, ValueError):
        return Response(
            {"error": "Valid latitude and longitude are required."},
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

    try:
        profile = WorkerProfile.objects.get(
            user=request.user
        )

    except WorkerProfile.DoesNotExist:
        return Response(
            {"error": "Worker profile not found."},
            status=status.HTTP_404_NOT_FOUND
        )

    if profile.verification_status != "APPROVED":
        from bookings.models import Booking
        has_active = Booking.objects.filter(
            worker=profile,
            status__in=["PENDING", "ACCEPTED", "ON_THE_WAY", "IN_PROGRESS"]
        ).exists()
        if not has_active:
            return Response(
                {"error": "Your account is awaiting admin approval."},
                status=status.HTTP_403_FORBIDDEN
            )

    profile.latitude = latitude
    profile.longitude = longitude

    profile.save(
        update_fields=[
            "latitude",
            "longitude",
            "updated_at"
        ]
    )

    return Response({
        "message": "Location updated successfully.",
        "latitude": profile.latitude,
        "longitude": profile.longitude,
    })


# --------------------------------------------------
# WORKER - ONLINE / OFFLINE AVAILABILITY
# --------------------------------------------------

@api_view(["POST"])
@permission_classes([IsAuthenticated])
def update_availability(request):

    if request.user.role != "WORKER":
        return Response(
            {"error": "Only workers can update availability."},
            status=status.HTTP_403_FORBIDDEN
        )

    is_available = request.data.get("is_available")

    if not isinstance(is_available, bool):
        return Response(
            {"error": "is_available must be true or false."},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        with transaction.atomic():

            profile = WorkerProfile.objects.select_for_update().get(
                user=request.user
            )

            if profile.verification_status != "APPROVED":
                return Response(
                    {"error": "Your account is not approved."},
                    status=status.HTTP_403_FORBIDDEN
                )

            if not request.user.is_active:
                return Response(
                    {"error": "Your account is inactive."},
                    status=status.HTTP_403_FORBIDDEN
                )

            if is_available:

                if (
                    profile.latitude is None
                    or profile.longitude is None
                ):
                    return Response(
                        {
                            "error": (
                                "Update your GPS location "
                                "before going online."
                            )
                        },
                        status=status.HTTP_400_BAD_REQUEST
                    )

                if worker_has_active_booking(profile):
                    return Response(
                        {
                            "error": (
                                "You have an active booking. "
                                "Complete or resolve it first."
                            )
                        },
                        status=status.HTTP_400_BAD_REQUEST
                    )

            profile.is_available = is_available

            profile.save(
                update_fields=[
                    "is_available",
                    "updated_at"
                ]
            )

        return Response({
            "message": (
                "You are now online."
                if is_available
                else "You are now offline."
            ),
            "is_available": profile.is_available,
        })

    except WorkerProfile.DoesNotExist:
        return Response(
            {"error": "Worker profile not found."},
            status=status.HTTP_404_NOT_FOUND
        )


# --------------------------------------------------
# CUSTOMER - FIND NEARBY APPROVED WORKERS (MAX 30 KM LOCAL AREA)
# --------------------------------------------------

MAX_LOCAL_RADIUS_KM = 30.0

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def nearby_workers(request):

    if (
        request.user.role != "CUSTOMER"
        and not request.user.is_staff
        and not request.user.is_superuser
        and str(request.user.role).upper() != "ADMIN"
    ):
        return Response(
            {"error": "Only customers can search for workers."},
            status=status.HTTP_403_FORBIDDEN
        )

    try:
        customer_latitude = float(
            request.query_params.get("latitude")
        )

        customer_longitude = float(
            request.query_params.get("longitude")
        )

        raw_radius = float(
            request.query_params.get("radius", MAX_LOCAL_RADIUS_KM)
        )

        # Strictly enforce the 30 km local area boundary
        radius = min(max(raw_radius, 0.1), MAX_LOCAL_RADIUS_KM)

    except (TypeError, ValueError):
        return Response(
            {
                "error": (
                    "Valid latitude and longitude are required."
                )
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    if not (-90 <= customer_latitude <= 90):
        return Response(
            {"error": "Invalid latitude."},
            status=status.HTTP_400_BAD_REQUEST
        )

    if not (-180 <= customer_longitude <= 180):
        return Response(
            {"error": "Invalid longitude."},
            status=status.HTTP_400_BAD_REQUEST
        )

    service = request.query_params.get("service", "").strip()

    workers = WorkerProfile.objects.select_related(
        "user"
    ).filter(
        verification_status="APPROVED",
        is_available=True,
        user__is_active=True,
        latitude__isnull=False,
        longitude__isnull=False,
    )

    if service:
        from django.db.models import Q
        s_lower = service.casefold().strip()
        synonyms = {
            "plumber": ["plumbing", "plumber"],
            "plumbing": ["plumbing", "plumber"],
            "electrician": ["electrical", "electrician"],
            "electrical": ["electrical", "electrician"],
            "carpenter": ["carpentry", "carpenter"],
            "carpentry": ["carpentry", "carpenter"],
            "cleaner": ["cleaning", "cleaner"],
            "cleaning": ["cleaning", "cleaner"],
            "painter": ["painting", "painter"],
            "painting": ["painting", "painter"],
            "mechanic": ["mechanic", "appliance", "repair"],
            "gardener": ["gardening", "gardener"],
            "ac": ["ac repair", "appliance", "ac"],
        }
        search_terms = synonyms.get(s_lower, [service, s_lower])
        q_obj = Q()
        for term in search_terms:
            q_obj |= Q(service_category__icontains=term)
        workers = workers.filter(q_obj)

    nearby_list = []

    for worker in workers:

        distance = calculate_distance(
            customer_latitude,
            customer_longitude,
            worker.latitude,
            worker.longitude
        )

        # Strictly enforce 30 km local area distance limit
        if distance <= radius and distance <= MAX_LOCAL_RADIUS_KM:

            reviews_agg = worker.received_reviews.aggregate(
                avg=models.Avg("rating"),
                count=models.Count("id")
            )
            avg_rating = reviews_agg.get("avg")
            rating_count = reviews_agg.get("count", 0)

            nearby_list.append({
                "worker_id": worker.id,
                "user_id": worker.user.id,
                "first_name": worker.user.first_name,
                "last_name": worker.user.last_name,
                "name": (
                    worker.user.get_full_name()
                    or worker.user.email
                ),
                "email": worker.user.email,
                "phone": worker.user.phone,
                "service_category": worker.service_category,
                "experience_years": worker.experience_years,
                "hourly_rate": float(worker.hourly_rate) if hasattr(worker, 'hourly_rate') and worker.hourly_rate else 299.0,
                "service_area": worker.service_area or worker.address,
                "description": worker.description,
                "address": worker.address,
                "latitude": float(worker.latitude),
                "longitude": float(worker.longitude),
                "distance": round(distance, 2),
                "rating": round(float(avg_rating), 1) if avg_rating is not None else None,
                "rating_count": rating_count,
                "verification_status": worker.verification_status,
                "is_available": worker.is_available,
            })

    nearby_list.sort(
        key=lambda worker: worker["distance"]
    )

    return Response({
        "count": len(nearby_list),
        "radius_km": radius,
        "workers": nearby_list,
    })


# --------------------------------------------------
# WORKER - DETAIL VIEW (FOR CUSTOMERS)
# --------------------------------------------------

@api_view(["GET"])
@permission_classes([IsAuthenticated])
def worker_detail(request, worker_id):

    worker = get_object_or_404(
        WorkerProfile.objects.select_related("user"),
        id=worker_id,
        verification_status="APPROVED",
        user__is_active=True
    )

    reviews_agg = worker.received_reviews.aggregate(
        avg=models.Avg("rating"),
        count=models.Count("id")
    )
    avg_rating = reviews_agg.get("avg")
    rating_count = reviews_agg.get("count", 0)

    reviews = worker.received_reviews.select_related("customer").order_by("-created_at")[:10]
    review_data = [{
        "id": r.id,
        "customer_name": r.customer.get_full_name() or r.customer.email,
        "rating": r.rating,
        "comment": r.comment,
        "created_at": r.created_at,
    } for r in reviews]

    return Response({
        "worker_id": worker.id,
        "name": worker.user.get_full_name() or worker.user.email,
        "email": worker.user.email,
        "phone": worker.user.phone,
        "service_category": worker.service_category,
        "experience_years": worker.experience_years,
        "hourly_rate": float(worker.hourly_rate) if hasattr(worker, 'hourly_rate') and worker.hourly_rate else 299.0,
        "service_area": worker.service_area or worker.address,
        "description": worker.description,
        "address": worker.address,
        "rating": round(float(avg_rating), 1) if avg_rating is not None else None,
        "rating_count": rating_count,
        "reviews": review_data
    })


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def worker_earnings(request):
    if request.user.role != "WORKER":
        return Response(
            {"error": "Worker access only."},
            status=status.HTTP_403_FORBIDDEN
        )

    try:
        worker = WorkerProfile.objects.get(user=request.user)
    except WorkerProfile.DoesNotExist:
        return Response(
            {"error": "Worker profile not found."},
            status=status.HTTP_404_NOT_FOUND
        )

    from bookings.models import Booking
    from django.utils import timezone
    from datetime import timedelta

    completed = Booking.objects.filter(worker=worker, status="COMPLETED")

    # All-time Total calculations
    total_earnings = completed.aggregate(total=models.Sum("amount"))["total"] or 0
    online_earnings = completed.filter(payment_method="ONLINE", payment_status="PAID").aggregate(total=models.Sum("amount"))["total"] or 0
    cash_earnings = completed.filter(payment_method="CASH").aggregate(total=models.Sum("amount"))["total"] or 0
    pending_amount = completed.filter(payment_status="PENDING").aggregate(total=models.Sum("amount"))["total"] or 0
    total_jobs = completed.count()

    # Daily Calculations (Today)
    today = timezone.localdate() if hasattr(timezone, "localdate") else timezone.now().date()
    today_completed = completed.filter(updated_at__date=today)
    today_earnings = today_completed.aggregate(total=models.Sum("amount"))["total"] or 0
    today_jobs = today_completed.count()
    today_online = today_completed.filter(payment_method="ONLINE", payment_status="PAID").aggregate(total=models.Sum("amount"))["total"] or 0
    today_cash = today_completed.filter(payment_method="CASH").aggregate(total=models.Sum("amount"))["total"] or 0

    # 7-Day Daily Breakdown (Today back to 6 days ago)
    daily_breakdown = []
    for i in range(6, -1, -1):
        target_date = today - timedelta(days=i)
        day_qs = completed.filter(updated_at__date=target_date)
        day_amount = float(day_qs.aggregate(total=models.Sum("amount"))["total"] or 0)
        day_jobs_count = day_qs.count()

        label = "Today" if i == 0 else "Yesterday" if i == 1 else target_date.strftime("%a, %b %d")
        daily_breakdown.append({
            "date": target_date.strftime("%Y-%m-%d"),
            "label": label,
            "short_day": target_date.strftime("%a"),
            "amount": day_amount,
            "jobs_count": day_jobs_count,
        })

    # Recent completed jobs breakdown
    recent_jobs = []
    for b in completed.select_related("customer").order_by("-updated_at")[:15]:
        recent_jobs.append({
            "id": b.id,
            "customer_name": b.customer.get_full_name() or b.customer.email,
            "service_category": b.service_category,
            "amount": float(b.amount),
            "payment_method": b.payment_method,
            "payment_status": b.payment_status,
            "date": b.updated_at.strftime("%Y-%m-%d %H:%M") if b.updated_at else "",
            "is_today": b.updated_at.date() == today if b.updated_at else False,
        })

    return Response({
        "total_earnings": float(total_earnings),
        "total_completed_jobs": total_jobs,
        "completed_bookings": total_jobs,
        "online_earnings": float(online_earnings),
        "cash_earnings": float(cash_earnings),
        "pending_amount": float(pending_amount),
        "today_earnings": float(today_earnings),
        "today_jobs": today_jobs,
        "today_online": float(today_online),
        "today_cash": float(today_cash),
        "daily_breakdown": daily_breakdown,
        "recent_completed_jobs": recent_jobs,
        "hourly_rate": float(worker.hourly_rate) if hasattr(worker, "hourly_rate") and worker.hourly_rate else 299.0,
    })
