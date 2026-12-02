from .models import Notification


def send_notification(
    recipient,
    title,
    message,
    booking=None
):
    return Notification.objects.create(
        recipient=recipient,
        booking=booking,
        title=title,
        message=message
    )