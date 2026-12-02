from django.urls import path
from . import views

urlpatterns = [
    path("", views.service_list, name="service_list"),
    path("all/", views.all_services_admin, name="all_services"),

    path(
        "add/",
        views.add_service,
        name="add_service"
    ),

    path(
        "<int:service_id>/update/",
        views.update_service,
        name="update_service"
    ),

    path(
        "<int:service_id>/delete/",
        views.delete_service,
        name="delete_service"
    ),
]