from django.urls import path
from . import admin_views
from bookings import admin_views as booking_admin_views

urlpatterns = [
    path(
        "dashboard/",
        admin_views.admin_dashboard_stats
    ),
    path(
        "workers/",
        admin_views.admin_worker_list
    ),
    path(
        "workers/<int:worker_id>/verify/",
        admin_views.verify_worker
    ),
    path(
        "users/",
        admin_views.admin_user_list
    ),
    path(
        "users/<int:user_id>/status/",
        admin_views.toggle_user_status
    ),
    path(
        "reviews/",
        admin_views.admin_reviews_list
    ),
    path(
        "complaints/",
        admin_views.admin_complaints_list
    ),
    path(
        "bookings/",
        booking_admin_views.admin_booking_list
    ),
    path(
        "bookings/<int:booking_id>/cancel/",
        booking_admin_views.admin_cancel_booking
    ),
]