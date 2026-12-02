from django.shortcuts import get_object_or_404
from rest_framework.decorators import (
    api_view,
    permission_classes,
)
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status

from .models import Booking, Review
from .review_serializers import ReviewSerializer
from workers.models import WorkerProfile


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def create_review(request, booking_id=None):

    if request.user.role != "CUSTOMER":
        return Response(
            {"error": "Only customers can submit reviews."},
            status=status.HTTP_403_FORBIDDEN
        )

    b_id = booking_id or request.data.get("booking") or request.data.get("booking_id")

    if not b_id:
        return Response(
            {"error": "Booking ID is required."},
            status=status.HTTP_400_BAD_REQUEST
        )

    booking = get_object_or_404(
        Booking,
        id=b_id,
        customer=request.user
    )

    if booking.status != "COMPLETED":
        return Response(
            {"error": "You can review only completed bookings."},
            status=status.HTTP_400_BAD_REQUEST
        )

    if Review.objects.filter(booking=booking).exists():
        return Response(
            {"error": "This booking has already been reviewed."},
            status=status.HTTP_400_BAD_REQUEST
        )

    serializer = ReviewSerializer(data=request.data)

    if serializer.is_valid():
        review = serializer.save(
            booking=booking,
            customer=request.user,
            worker=booking.worker
        )

        return Response(
            ReviewSerializer(review).data,
            status=status.HTTP_201_CREATED
        )

    return Response(
        serializer.errors,
        status=status.HTTP_400_BAD_REQUEST
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def my_worker_reviews(request):

    if request.user.role != "WORKER":
        return Response(
            {"error": "Only workers can access this endpoint."},
            status=status.HTTP_403_FORBIDDEN
        )

    try:
        worker = WorkerProfile.objects.get(user=request.user)
    except WorkerProfile.DoesNotExist:
        return Response(
            {"error": "Worker profile not found."},
            status=status.HTTP_404_NOT_FOUND
        )

    reviews = Review.objects.filter(worker=worker).select_related("customer", "booking")

    serializer = ReviewSerializer(reviews, many=True)

    average_rating = None
    if reviews.exists():
        from django.db.models import Avg
        average_rating = reviews.aggregate(average=Avg("rating"))["average"]

    return Response({
        "average_rating": round(average_rating, 1) if average_rating is not None else None,
        "total_reviews": reviews.count(),
        "reviews": serializer.data
    })


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def list_all_reviews(request):
    reviews = Review.objects.select_related("customer", "worker__user", "booking").order_by("-created_at")
    serializer = ReviewSerializer(reviews, many=True)
    return Response(serializer.data)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def worker_reviews(request, worker_id):

    worker = get_object_or_404(
        WorkerProfile,
        id=worker_id,
        verification_status="APPROVED"
    )

    reviews = Review.objects.filter(worker=worker)

    serializer = ReviewSerializer(
        reviews,
        many=True
    )

    average_rating = None

    if reviews.exists():
        from django.db.models import Avg
        average_rating = reviews.aggregate(
            average=Avg("rating")
        )["average"]

    return Response({
        "average_rating": round(average_rating, 1)
        if average_rating is not None else None,
        "total_reviews": reviews.count(),
        "reviews": serializer.data
    })