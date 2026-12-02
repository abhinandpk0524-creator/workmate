
from django.contrib import admin
from .models import WorkerProfile


@admin.register(WorkerProfile)
class WorkerProfileAdmin(admin.ModelAdmin):

    list_display = (
        'user',
        'service_category',
        'experience_years',
        'verification_status',
        'is_available',
    )

    list_filter = (
        'verification_status',
        'is_available',
        'service_category',
    )

    search_fields = (
        'user__email',
        'service_category',
    )

    list_editable = (
        'verification_status',
    )

    readonly_fields = (
        'created_at',
        'updated_at',
    )
