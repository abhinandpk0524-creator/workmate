
from django.urls import path
from . import views

from .views import (
    register_api,
    CustomLoginView,
    profile_api
)

from rest_framework_simplejwt.views import TokenRefreshView


urlpatterns = [

    path(
        'register/',
        register_api,
        name='register'
    ),

    path(
        'login/',
        CustomLoginView.as_view(),
        name='login'
    ),

    path(
        'profile/',
        profile_api,
        name='profile'
    ),

    path(
        'token/refresh/',
        TokenRefreshView.as_view(),
        name='token_refresh'
    ),


    path(
        "customer/profile/",
        views.customer_profile,
        name="customer_profile"
    ),
    path(
        "customer-profile/",
        views.customer_profile,
        name="customer_profile_alias"
    ),
    path(
        "worker/profile/",
        views.worker_profile,
        name="worker_profile"
    ),
    path(
        "worker-profile/",
        views.worker_profile,
        name="worker_profile_alias"
    ),
]