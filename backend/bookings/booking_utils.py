from .models import Booking


ACTIVE_BOOKING_STATUSES = [
    "PENDING",
    "ACCEPTED",
    "IN_PROGRESS",
]


def worker_has_active_booking(worker, exclude_booking_id=None, include_pending=True):
    statuses = (
        ACTIVE_BOOKING_STATUSES
        if include_pending
        else ["ACCEPTED", "IN_PROGRESS"]
    )
    qs = Booking.objects.filter(
        worker=worker,
        status__in=statuses
    )
    if exclude_booking_id:
        qs = qs.exclude(id=exclude_booking_id)
    return qs.exists()


def restore_worker_availability(worker):
    """
    Restore availability after a rejected or cancelled
    booking only when no other active booking exists.
    """
    if (
        worker.verification_status == "APPROVED"
        and worker.user.is_active
        and worker.latitude is not None
        and worker.longitude is not None
        and not worker_has_active_booking(worker)
    ):
        worker.is_available = True
    else:
        worker.is_available = False

    worker.save(update_fields=["is_available", "updated_at"])