from django.core.management.base import BaseCommand
from accounts.models import CustomUser
from workers.models import WorkerProfile
from services.models import ServiceCategory
from bookings.models import Booking


class Command(BaseCommand):
    help = "Seeds demo users, services, Kochi-based worker profiles, and sample bookings."

    def handle(self, *args, **options):
        # 1. Service Categories
        categories = [
            ("Electrical", "Licensed electricians for wiring, fixtures, inverter setup, and emergency tripping fixes."),
            ("Plumbing", "Certified plumbers for leak repair, pipe fitting, sanitary installations, and pump fixes."),
            ("Carpentry", "Woodworkers for furniture repairs, door lock installation, and custom cabinetry."),
            ("Painting", "Interior & exterior house painting, damp sealing, and waterproof coatings."),
            ("Cleaning", "Deep home sanitization, kitchen chimney cleaning, sofa and bathroom scrubbing."),
            ("AC Repair", "HVAC technicians for split/window AC servicing, gas charging, and filter maintenance."),
            ("Construction", "Masonry, tile laying, wall plastering, and structural renovation works."),
            ("Vehicle Repair", "Two-wheeler and four-wheeler mechanic breakdown and routine servicing."),
            ("Gardening", "Lawn mowing, organic balcony gardens, tree trimming, and landscaping."),
            ("Moving", "Packers and movers for safe house shifting and heavy furniture relocation."),
        ]
        for name, desc in categories:
            ServiceCategory.objects.update_or_create(
                name=name,
                defaults={"description": desc, "is_active": True}
            )
        self.stdout.write(self.style.SUCCESS("✓ Service categories verified."))

        # 2. Admin User
        admin, _ = CustomUser.objects.get_or_create(
            email="admin@gmail.com",
            defaults={
                "first_name": "System",
                "last_name": "Admin",
                "role": "ADMIN",
                "is_staff": True,
                "is_superuser": True,
                "is_active": True,
            }
        )
        admin.set_password("admin123")
        admin.role = "ADMIN"
        admin.is_staff = True
        admin.is_superuser = True
        admin.is_active = True
        admin.save()
        self.stdout.write(self.style.SUCCESS("✓ Admin user ready: admin@gmail.com / admin123"))

        # 3. Customer in Kochi (Palarivattom)
        customer, _ = CustomUser.objects.get_or_create(
            email="customer@example.com",
            defaults={
                "first_name": "Priya",
                "last_name": "Nair",
                "phone": "9847019999",
                "role": "CUSTOMER",
                "is_active": True,
            }
        )
        customer.set_password("customer123")
        customer.role = "CUSTOMER"
        customer.first_name = "Priya"
        customer.last_name = "Nair"
        customer.phone = "9847019999"
        customer.is_active = True
        customer.save()
        self.stdout.write(self.style.SUCCESS("✓ Customer ready: customer@example.com / customer123 (Palarivattom, Kochi)"))

        # 4. Kochi-Based Workers Across Multiple Categories
        kochi_workers = [
            {
                "email": "rahul@example.com",
                "first_name": "Rahul",
                "last_name": "Varma",
                "phone": "9847012345",
                "category": "Electrical",
                "experience": 6,
                "rate": 350.00,
                "area": "Edappally, Kochi (Near Lulu Mall)",
                "address": "Toll Junction, Edappally, Kochi 682024",
                "lat": 10.0236,
                "lon": 76.3116,
                "desc": "Certified master electrician. Fast response for power tripping, inverter installation, MCB fixes, and concealed house wiring in Edappally, Kalamassery & Kakkanad.",
            },
            {
                "email": "sreejith.plumber@example.com",
                "first_name": "Sreejith",
                "last_name": "Menon",
                "phone": "9847023456",
                "category": "Plumbing",
                "experience": 8,
                "rate": 299.00,
                "area": "Palarivattom, Kochi",
                "address": "Pipeline Road, Palarivattom, Kochi 682025",
                "lat": 10.0033,
                "lon": 76.3072,
                "desc": "Expert plumber for bathroom sanitary fittings, pressure pump repair, overhead tank leaks, and kitchen sink clogging issues.",
            },
            {
                "email": "anoop.acrepair@example.com",
                "first_name": "Anoop",
                "last_name": "Joseph",
                "phone": "9847034567",
                "category": "AC Repair",
                "experience": 5,
                "rate": 399.00,
                "area": "Kakkanad / Infopark, Kochi",
                "address": "Infopark Expressway, Kakkanad, Kochi 682030",
                "lat": 10.0159,
                "lon": 76.3419,
                "desc": "Specialist in split & inverter AC jet wash, refrigerant gas recharging, capacitor/PCB replacements, and cooling performance diagnostics.",
            },
            {
                "email": "manoj.carpenter@example.com",
                "first_name": "Manoj",
                "last_name": "Kumar",
                "phone": "9847045678",
                "category": "Carpentry",
                "experience": 10,
                "rate": 320.00,
                "area": "MG Road / Ernakulam South, Kochi",
                "address": "Chittoor Road, Near South Railway Station, Kochi 682016",
                "lat": 9.9676,
                "lon": 76.2872,
                "desc": "Skilled craftsman for modular kitchen assembly, hinge/lock adjustments, wooden door repairs, and premium polish finishes.",
            },
            {
                "email": "thomas.painter@example.com",
                "first_name": "Thomas",
                "last_name": "Kurian",
                "phone": "9847056789",
                "category": "Painting",
                "experience": 7,
                "rate": 280.00,
                "area": "Fort Kochi, Kochi",
                "address": "Bazaar Road, Fort Kochi, Kochi 682001",
                "lat": 9.9658,
                "lon": 76.2421,
                "desc": "Professional painting contractor for exterior weatherproofing, interior wall Royale finishes, primer application, and texture designs.",
            },
            {
                "email": "biju.cleaner@example.com",
                "first_name": "Biju",
                "last_name": "Narayanan",
                "phone": "9847067890",
                "category": "Cleaning",
                "experience": 4,
                "rate": 250.00,
                "area": "Aluva Bypass, Kochi",
                "address": "Bank Junction, Aluva, Kochi 683101",
                "lat": 10.1076,
                "lon": 76.3516,
                "desc": "Complete deep home cleaning, sofa & fabric shampooing, kitchen tile degreasing, and post-renovation disinfection services.",
            },
            {
                "email": "dileep.construction@example.com",
                "first_name": "Dileep",
                "last_name": "Nair",
                "phone": "9847078901",
                "category": "Construction",
                "experience": 12,
                "rate": 450.00,
                "area": "Tripunithura, Kochi",
                "address": "Statue Junction, Tripunithura, Kochi 682301",
                "lat": 9.9497,
                "lon": 76.3458,
                "desc": "Civil contractor for masonry, tile replacement, bathroom remodelling, waterproofing, and structural crack sealing.",
            },
            {
                "email": "akhil.mechanic@example.com",
                "first_name": "Akhil",
                "last_name": "Raj",
                "phone": "9847089012",
                "category": "Vehicle Repair",
                "experience": 6,
                "rate": 350.00,
                "area": "Vyttila Mobility Hub, Kochi",
                "address": "SA Road, Near Vyttila Hub, Kochi 682019",
                "lat": 9.9664,
                "lon": 76.3190,
                "desc": "Two-wheeler and four-wheeler mobile mechanic for emergency breakdown, battery jumpstart, brake maintenance, and clutch repairs.",
            },
            {
                "email": "shaji.gardener@example.com",
                "first_name": "Shaji",
                "last_name": "George",
                "phone": "9847090123",
                "category": "Gardening",
                "experience": 5,
                "rate": 260.00,
                "area": "Kalamassery, Kochi",
                "address": "Premier Junction, Kalamassery, Kochi 683104",
                "lat": 10.0537,
                "lon": 76.3216,
                "desc": "Garden beautification, organic pesticide treatment, lawn edging, balcony potted plant curation, and ornamental trimming.",
            },
            {
                "email": "vipin.mover@example.com",
                "first_name": "Vipin",
                "last_name": "Das",
                "phone": "9847001234",
                "category": "Moving",
                "experience": 4,
                "rate": 400.00,
                "area": "Kaloor, Kochi",
                "address": "Stadium Link Road, Kaloor, Kochi 682017",
                "lat": 9.9984,
                "lon": 76.2999,
                "desc": "Careful packers & movers for household goods, safe electronics crating, furniture shifting, and loading/unloading in Ernakulam.",
            },
            {
                "email": "vishnu.electrician@example.com",
                "first_name": "Vishnu",
                "last_name": "Prasad",
                "phone": "9847011223",
                "category": "Electrical",
                "experience": 4,
                "rate": 310.00,
                "area": "Cheranallur / Aster Medcity, Kochi",
                "address": "Container Road, Cheranallur, Kochi 682034",
                "lat": 10.0461,
                "lon": 76.2797,
                "desc": "Quick-turnaround electrician covering North Kochi, Varapuzha, and Container Road. Specializes in emergency night repairs.",
            },
            {
                "email": "faisal.plumber@example.com",
                "first_name": "Faisal",
                "last_name": "Mohammed",
                "phone": "9847022334",
                "category": "Plumbing",
                "experience": 7,
                "rate": 310.00,
                "area": "Panampilly Nagar / Thevara, Kochi",
                "address": "Main Avenue, Panampilly Nagar, Kochi 682036",
                "lat": 9.9406,
                "lon": 76.2989,
                "desc": "Prompt plumbing solutions for high-rise apartments, drainage unblocking, concealed pipe tracing, and bathroom fixtures.",
            },
        ]

        created_workers = []
        for w in kochi_workers:
            u, _ = CustomUser.objects.get_or_create(
                email=w["email"],
                defaults={
                    "first_name": w["first_name"],
                    "last_name": w["last_name"],
                    "phone": w["phone"],
                    "role": "WORKER",
                    "is_active": True,
                }
            )
            u.set_password("worker123")
            u.first_name = w["first_name"]
            u.last_name = w["last_name"]
            u.phone = w["phone"]
            u.role = "WORKER"
            u.is_active = True
            u.save()

            wp, _ = WorkerProfile.objects.get_or_create(
                user=u,
                defaults={
                    "service_category": w["category"],
                    "experience_years": w["experience"],
                    "hourly_rate": w["rate"],
                    "service_area": w["area"],
                    "address": w["address"],
                    "description": w["desc"],
                    "latitude": w["lat"],
                    "longitude": w["lon"],
                    "verification_status": "APPROVED",
                    "is_available": True,
                }
            )
            wp.service_category = w["category"]
            wp.experience_years = w["experience"]
            wp.hourly_rate = w["rate"]
            wp.service_area = w["area"]
            wp.address = w["address"]
            wp.description = w["desc"]
            wp.latitude = w["lat"]
            wp.longitude = w["lon"]
            wp.verification_status = "APPROVED"
            wp.is_available = True
            wp.save()
            created_workers.append(wp)
            self.stdout.write(self.style.SUCCESS(f"✓ Approved Worker in Kochi ({w['category']}): {w['email']} / worker123 - {w['area']}"))

        # 5. Pending Worker for Admin Verification Test
        pending_user, _ = CustomUser.objects.get_or_create(
            email="pending.worker@example.com",
            defaults={
                "first_name": "Karan",
                "last_name": "Verma",
                "phone": "9847099887",
                "role": "WORKER",
                "is_active": True,
            }
        )
        pending_user.set_password("worker123")
        pending_user.role = "WORKER"
        pending_user.is_active = True
        pending_user.save()

        p_profile, _ = WorkerProfile.objects.get_or_create(
            user=pending_user,
            defaults={
                "service_category": "Plumbing",
                "experience_years": 3,
                "hourly_rate": 280.00,
                "service_area": "Mattancherry, Kochi",
                "address": "Jew Town Road, Mattancherry, Kochi 682002",
                "description": "Plumber awaiting verification.",
                "verification_status": "PENDING",
                "is_available": False,
                "latitude": 9.9578,
                "longitude": 76.2580,
            }
        )
        p_profile.verification_status = "PENDING"
        p_profile.is_available = False
        p_profile.save()
        self.stdout.write(self.style.SUCCESS("✓ Pending Worker: pending.worker@example.com / worker123 (Mattancherry)"))

        # 6. Sample Live Bookings in Kochi for Testing Worker Tracking
        if created_workers:
            # Active ACCEPTED booking for Rahul Varma (Electrician)
            rahul_profile = created_workers[0]
            b1, _ = Booking.objects.get_or_create(
                customer=customer,
                worker=rahul_profile,
                service_category="Electrical",
                defaults={
                    "description": "Main circuit breaker tripping constantly in living room. Need urgent inspection.",
                    "service_address": "Palarivattom Junction, Ernakulam, Kochi 682025",
                    "customer_latitude": 10.0033,
                    "customer_longitude": 76.3072,
                    "status": "ACCEPTED",
                    "payment_method": "ONLINE",
                    "payment_status": "PAID",
                    "amount": 350.00,
                    "transaction_id": "TXN_KOCHI_DEMO_01",
                }
            )
            b1.status = "ACCEPTED"
            b1.service_address = "Palarivattom Junction, Ernakulam, Kochi 682025"
            b1.customer_latitude = 10.0033
            b1.customer_longitude = 76.3072
            b1.payment_status = "PAID"
            b1.save()
            self.stdout.write(self.style.SUCCESS(f"✓ Sample ACCEPTED Booking #{b1.id} created between customer and Rahul Varma!"))

            # PENDING booking for Sreejith Menon (Plumbing)
            if len(created_workers) > 1:
                sreejith_profile = created_workers[1]
                b2, _ = Booking.objects.get_or_create(
                    customer=customer,
                    worker=sreejith_profile,
                    service_category="Plumbing",
                    defaults={
                        "description": "Kitchen tap leaking and wash basin drain pipe loose.",
                        "service_address": "Jawahar Nagar, Kadavanthra, Kochi 682020",
                        "customer_latitude": 9.9678,
                        "customer_longitude": 76.3012,
                        "status": "PENDING",
                        "payment_method": "CASH",
                        "payment_status": "PENDING",
                        "amount": 299.00,
                    }
                )
                b2.status = "PENDING"
                b2.service_address = "Jawahar Nagar, Kadavanthra, Kochi 682020"
                b2.customer_latitude = 9.9678
                b2.customer_longitude = 76.3012
                b2.save()
                self.stdout.write(self.style.SUCCESS(f"✓ Sample PENDING Booking #{b2.id} created (Worker can Accept to unlock tracking)!"))

        self.stdout.write(self.style.SUCCESS("\nAll Kochi dummy workers, services, and live bookings seeded successfully!"))
