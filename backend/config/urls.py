"""config URL Configuration

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/3.2/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""

from django.contrib import admin
from django.urls import path, include
from bookings import notification_views, review_views

urlpatterns = [

    path('admin/', admin.site.urls),

    path('api/auth/', include('accounts.urls')),
    path('api/workers/', include('workers.urls')),
    path('api/bookings/', include('bookings.urls')),
    path('api/services/', include('services.urls')),
    path('api/admin/', include('accounts.admin_urls')),
    path('api/notifications/', include([
        path('', notification_views.my_notifications, name='direct_notifications'),
        path('<int:notification_id>/read/', notification_views.mark_notification_read, name='direct_notification_read'),
        path('read-all/', notification_views.mark_all_notifications_read, name='direct_notification_read_all'),
    ])),
    path('api/reviews/', include([
        path('', review_views.list_all_reviews, name='direct_reviews'),
        path('create/', review_views.create_review, name='direct_review_create'),
        path('worker/<int:worker_id>/', review_views.worker_reviews, name='direct_worker_reviews'),
        path('my/', review_views.my_worker_reviews, name='direct_my_reviews'),
    ])),

]
