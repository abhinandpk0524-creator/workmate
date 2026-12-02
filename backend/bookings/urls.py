from django.urls import path
from . import views
from . import notification_views
from . import review_views
from . import admin_views
from . import ai_views

urlpatterns = [
    # AI Work Assistant Chatbot
    path("ai-assistant/", ai_views.ai_assistant_chat, name="ai_assistant_chat"),

    # Bookings
    path("create/", views.create_booking, name="create_booking"),
    path("my/", views.my_bookings, name="my_bookings"),
    path(
        "<int:booking_id>/respond/",
        views.respond_booking,
        name="respond_booking"
    ),
    path(
        "<int:booking_id>/journey/",
        views.start_journey_booking,
        name="start_journey_booking"
    ),
    path(
        "<int:booking_id>/start/",
        views.start_booking,
        name="start_booking"
    ),
    path(
        "<int:booking_id>/complete/",
        views.complete_booking,
        name="complete_booking"
    ),
    path(
        "<int:booking_id>/cancel/",
        views.cancel_booking,
        name="cancel_booking"
    ),
    path(
        "<int:booking_id>/pay/",
        views.pay_booking,
        name="pay_booking"
    ),
    path(
        "<int:booking_id>/track/",
        views.track_booking,
        name="track_booking"
    ),
    path(
        "<int:booking_id>/complaint/",
        views.create_complaint,
        name="create_complaint"
    ),
    path(
        "complaints/",
        views.list_complaints,
        name="list_complaints"
    ),
    path(
        "complaints/<int:complaint_id>/resolve/",
        views.resolve_complaint,
        name="resolve_complaint"
    ),

    # Notifications
    path(
        "notifications/",
        notification_views.my_notifications,
        name="notifications"
    ),
    path(
        "notifications/<int:notification_id>/read/",
        notification_views.mark_notification_read,
        name="mark_notification_read"
    ),
    path(
        "notifications/read-all/",
        notification_views.mark_all_notifications_read,
        name="mark_all_notifications_read"
    ),

    # Reviews
    path(
        "reviews/",
        review_views.list_all_reviews,
        name="list_reviews"
    ),
    path(
        "reviews/create/",
        review_views.create_review,
        name="create_review_body"
    ),
    path(
        "<int:booking_id>/review/",
        review_views.create_review,
        name="create_review_param"
    ),
    path(
        "reviews/worker/<int:worker_id>/",
        review_views.worker_reviews,
        name="worker_reviews"
    ),
    path(
        "reviews/my/",
        review_views.my_worker_reviews,
        name="my_worker_reviews"
    ),

    # Admin Bookings
    path(
        "admin/",
        admin_views.admin_booking_list,
        name="admin_bookings"
    ),
    path(
        "admin/<int:booking_id>/cancel/",
        admin_views.admin_cancel_booking,
        name="admin_cancel_booking"
    ),
]