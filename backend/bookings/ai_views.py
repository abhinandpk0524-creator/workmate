import re
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework import status

AI_KNOWLEDGE_BASE = [
    {
        "keywords": ["distance", "30km", "30 km", "radius", "local", "boundary", "area"],
        "reply": (
            "📍 **WorkMate Local Area Policy (30 km Limit)**:\n\n"
            "WorkMate is strictly designed for local communities. Customers can only discover and book verified professionals located within a **30 km radius** of their current GPS location.\n\n"
            "• **Why 30 km?** This guarantees rapid dispatch (average 20–35 min arrival), zero inter-city transit delays, and genuine local accountability.\n"
            "• **How to search:** Simply click **'Share GPS Location'** on your dashboard, and our system automatically filters nearby verified workers within your 30 km neighborhood boundary."
        ),
        "suggestions": ["Find Nearby Workers", "How does tracking work?", "Emergency plumbing advice"]
    },
    {
        "keywords": ["electric", "electrical", "spark", "breaker", "trip", "switch", "wiring", "shock", "fuse", "power cut"],
        "reply": (
            "⚡ **Electrical Safety & Guidance**:\n\n"
            "⚠️ **Immediate Safety First:** If you notice sparking, burning odor, or buzzing sounds from an outlet or switchboard, immediately turn off the **Main MCB switch** in your distribution box.\n\n"
            "• **Common Causes of Tripped MCBs:** Overloaded appliances, ground faults, or short circuits in internal wiring.\n"
            "• **Cost Estimate:** Standard electrical service on WorkMate typically starts at ₹199–₹299/hr + hardware replacement costs.\n"
            "• **Next Step:** Do not handle live wiring yourself. Book a verified WorkMate electrician located within your 30 km local area for immediate inspection."
        ),
        "suggestions": ["Book an Electrician", "What is the 30km limit?", "Payment options"]
    },
    {
        "keywords": ["plumb", "water", "leak", "pipe", "tap", "drain", "clog", "sink", "flush", "sewage"],
        "reply": (
            "🚰 **Plumbing Troubleshooting & Emergency Guide**:\n\n"
            "1. **Shut Off the Supply:** Locate the angle stop valve under the sink or turn off the primary overhead tank valve to halt water damage.\n"
            "2. **Clogged Drains:** Try a plunger with hot water. Avoid pouring harsh chemical acids as they degrade PVC joints.\n"
            "3. **Low Pressure:** Often caused by sediment buildup in the faucet aerator or airlock in the solar/overhead lines.\n"
            "• **Estimated Rates:** Local WorkMate plumbers charge approx ₹199–₹349/hr depending on fixture complexity.\n"
            "• **Local Dispatch:** You can find available online plumbers within your 30 km area right from your dashboard."
        ),
        "suggestions": ["Find a Plumber", "How do I pay?", "Track worker live"]
    },
    {
        "keywords": ["ac", "air condition", "cooling", "cool", "filter", "compressor", "gas leak"],
        "reply": (
            "❄️ **AC Maintenance & Cooling Diagnosis**:\n\n"
            "• **AC running but room not cooling?**\n"
            "  1. Check if the air filters are clogged with dust (reduces airflow by up to 50%).\n"
            "  2. Verify if the outdoor condenser unit is unobstructed and receiving power.\n"
            "  3. Ice buildup on copper coils usually indicates low refrigerant (gas leak) or dirty indoor coils.\n"
            "• **Recommended Service:** A seasonal jet-pump deep cleaning or gas top-up.\n"
            "• **Average Cost:** ₹399–₹599 for standard split/window servicing. Book an approved technician nearby."
        ),
        "suggestions": ["Book AC Repair", "Check 30km radius", "Payment methods"]
    },
    {
        "keywords": ["carpent", "wood", "door", "hinge", "furniture", "lock", "cabinet", "shelf"],
        "reply": (
            "🔨 **Carpentry & Woodwork Solutions**:\n\n"
            "• **Swollen or sticking doors:** Common in humid seasons; requires subtle plane-edging and re-hinging.\n"
            "• **Loose hinges or creaking cabinets:** Dowel reinforcement and hydraulic soft-close hinges provide long-lasting repairs.\n"
            "• **Custom Furniture:** Our verified carpenters can build bespoke modular shelves, study desks, and wardrobes.\n"
            "• **Labor Rates:** Standard rates start around ₹249–₹399/hr on WorkMate."
        ),
        "suggestions": ["Book a Carpenter", "Paint advice", "Track booking"]
    },
    {
        "keywords": ["paint", "color", "wall", "waterproof", "damp", "primer", "coat"],
        "reply": (
            "🎨 **Painting & Surface Protection Tips**:\n\n"
            "• **Dampness / Peeling Paint:** Must be treated with a waterproof sealant primer before applying topcoats, otherwise new paint will bubble within months.\n"
            "• **Coats Required:** For quality color consistency, 1 coat of primer + 2 coats of emulsion are recommended.\n"
            "• **Finish Types:** Matte for ceilings/low-traffic areas; Satin/Sheen for easy washability in living rooms and kitchens."
        ),
        "suggestions": ["Find a Painter", "Cleaning services", "Book local worker"]
    },
    {
        "keywords": ["clean", "deep clean", "sofa", "kitchen", "sanitize", "pest"],
        "reply": (
            "✨ **Professional Cleaning Information**:\n\n"
            "• **Services Available:** Full home deep cleaning, sofa shampooing, kitchen chimney degreasing, and bathroom descaling.\n"
            "• **Equipment:** Our cleaning specialists carry commercial vacuum units, microfiber tools, and safe non-abrasive detergents."
        ),
        "suggestions": ["Book Home Cleaning", "30km distance rule", "Pricing details"]
    },
    {
        "keywords": ["pay", "payment", "gateway", "upi", "card", "cod", "cash", "refund"],
        "reply": (
            "💳 **WorkMate Payment Gateway & COD Options**:\n\n"
            "• **Payment Methods:**\n"
            "  1. **Secure Online Gateway:** Pay instantly via UPI (Google Pay, PhonePe, Paytm, BHIM), Credit/Debit Card (Visa, RuPay, MasterCard), or Net Banking.\n"
            "  2. **Cash on Delivery (COD):** Hand over cash or scan the worker's QR code only after the job is completed to your satisfaction.\n"
            "• **When does payment happen?** You can pay online immediately after requesting the booking or after the service is completed.\n"
            "• **Protection:** All payments are logged with a unique transaction reference ID and protected by WorkMate admin resolution."
        ),
        "suggestions": ["Track my worker", "30km local area rule", "How to book"]
    },
    {
        "keywords": ["track", "location", "gps", "accept", "route", "map", "arrival", "eta"],
        "reply": (
            "🗺️ **Live Worker Tracking Explained**:\n\n"
            "• **When does tracking start?** As soon as the assigned worker **accepts your booking** and transitions to 'Accepted' or 'On the way'.\n"
            "• **How to open tracking:** Go to your **'My Bookings'** tab on the Customer Dashboard and click the pulsing **'Live Tracking'** button.\n"
            "• **What you see:**\n"
            "  - Live Leaflet map with worker's real-time GPS pin.\n"
            "  - Straight-line route and remaining distance in kilometers.\n"
            "  - Real-time estimated time of arrival (ETA in minutes).\n"
            "  - Worker contact details for direct calls."
        ),
        "suggestions": ["Open Live Tracking", "Local 30km limit", "Payment options"]
    },
    {
        "keywords": ["how", "book", "start", "find", "use", "workmate"],
        "reply": (
            "🚀 **How to Book on WorkMate in 3 Steps**:\n\n"
            "1. **Share GPS:** Click 'Share GPS Location' on your dashboard to detect your local coordinates.\n"
            "2. **Discover Local Pros:** Choose a service (Electrical, Plumbing, AC, etc.) to view approved workers within your **30 km local boundary**.\n"
            "3. **Book & Track:** Submit your address, select Online Payment or COD. Once the worker accepts, follow their live GPS route to your doorstep!"
        ),
        "suggestions": ["Find Nearby Workers", "Payment gateway guide", "Electrical safety"]
    }
]

@api_view(["POST"])
@permission_classes([AllowAny])
def ai_assistant_chat(request):
    """
    AI Work Assistant endpoint that provides helpful, work-related diagnostic
    and booking advice for WorkMate users.
    """
    user_query = str(request.data.get("message", "")).strip()

    if not user_query:
        return Response(
            {"error": "Please provide a question or message."},
            status=status.HTTP_400_BAD_REQUEST
        )

    query_lower = user_query.lower()

    # Search knowledge base by matching keywords
    matched_entry = None
    max_matches = 0

    for entry in AI_KNOWLEDGE_BASE:
        matches = sum(1 for kw in entry["keywords"] if kw in query_lower)
        if matches > max_matches:
            max_matches = matches
            matched_entry = entry

    if matched_entry and max_matches > 0:
        reply = matched_entry["reply"]
        suggestions = matched_entry["suggestions"]
    else:
        reply = (
            f"I understand you're asking about: *\"{user_query}\"*\n\n"
            "As your **WorkMate AI Assistant**, here is what I recommend:\n\n"
            "• **Local Area Service:** Ensure your location is shared to connect with verified specialists within our **30 km local service boundary**.\n"
            "• **Inspection:** For repairs involving electricity, plumbing, or major appliances, a trained technician should inspect the issue firsthand to avoid damage.\n"
            "• **Booking:** You can book an approved technician directly from your dashboard with Cash on Delivery or Secure Online Gateway payment, and track their live GPS location once accepted."
        )
        suggestions = [
            "Find 30km Local Workers",
            "Electrical safety guide",
            "Plumbing leak advice",
            "Payment & live tracking"
        ]

    return Response({
        "reply": reply,
        "suggestions": suggestions,
        "status": "success"
    })
