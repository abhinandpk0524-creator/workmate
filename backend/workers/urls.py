from django.urls import path
from . import views

urlpatterns = [
    path(
        "my-profile/",
        views.my_worker_profile,
        name="my_worker_profile"
    ),
    path(
        "location/",
        views.update_location,
        name="update_location"
    ),
    path(
        "availability/",
        views.update_availability,
        name="update_availability"
    ),
    path(
        "nearby/",
        views.nearby_workers,
        name="nearby_workers"
    ),
    path(
        "<int:worker_id>/",
        views.worker_detail,
        name="worker_detail"
    ),
    path(
        "earnings/",
        views.worker_earnings,
        name="worker_earnings"
    ),
]