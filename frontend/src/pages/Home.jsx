import React, { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const categories = [
  {
    id: 1,
    name: "Electrical",
    icon: "bi-lightning-charge-fill",
    description: "Wiring, switchboards, lighting & appliances",
    color: "#6366f1",
    tag: "Popular",
    image: "https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: 2,
    name: "Plumbing",
    icon: "bi-droplet-fill",
    description: "Leakages, pipe fittings, taps & water systems",
    color: "#0ea5e9",
    tag: "Essential",
    image: "https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: 3,
    name: "Carpentry",
    icon: "bi-hammer",
    description: "Custom woodwork, furniture repairs & doors",
    color: "#f59e0b",
    tag: "Craft",
    image: "https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: 4,
    name: "Painting",
    icon: "bi-brush-fill",
    description: "Interior walls, exterior coats & waterproofing",
    color: "#ec4899",
    tag: "Trending",
    image: "https://images.unsplash.com/photo-1589939705384-5185137a7f0f?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: 5,
    name: "Cleaning",
    icon: "bi-stars",
    description: "Deep house cleaning, sofa, kitchen & sanitization",
    color: "#10b981",
    tag: "Top Rated",
    image: "https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: 6,
    name: "AC Repair",
    icon: "bi-snow",
    description: "Gas filling, filter service & AC installation",
    color: "#3b82f6",
    tag: "Seasonal",
    image: "https://images.unsplash.com/photo-1621905252507-b35492cc74b4?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: 7,
    name: "Construction",
    icon: "bi-building",
    description: "Masonry, tile fitting, plastering & renovation",
    color: "#eab308",
    tag: "Heavy",
    image: "https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: 8,
    name: "Vehicle Repair",
    icon: "bi-car-front-fill",
    description: "Car & two-wheeler doorstep service & tuneups",
    color: "#8b5cf6",
    tag: "On-Demand",
    image: "https://images.unsplash.com/photo-1486006920555-c77dce18193b?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: 9,
    name: "Gardening",
    icon: "bi-flower1",
    description: "Landscape upkeep, trimming, lawn care & plants",
    color: "#22c55e",
    tag: "Eco",
    image: "https://images.unsplash.com/photo-1558904541-efa8c4a08931?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: 10,
    name: "Moving",
    icon: "bi-truck",
    description: "Safe packing, loading & house shifting assistance",
    color: "#ef4444",
    tag: "Logistics",
    image: "https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=600&q=80",
  },
];

function Home() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [location, setLocation] = useState("");
  const [service, setService] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [searchMessage, setSearchMessage] = useState("");

  const routeLocation = useLocation();

  useEffect(() => {
    if (!routeLocation.hash) return;
    const id = routeLocation.hash.substring(1);
    const timer = setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({
        behavior: "smooth",
      });
    }, 100);
    return () => clearTimeout(timer);
  }, [routeLocation.hash]);

  const visibleCategories = showAll ? categories : categories.slice(0, 8);

  const handleSearch = (e) => {
    e.preventDefault();

    if (!location.trim() || !service) {
      setSearchMessage("Please enter your location and select a service category.");
      return;
    }

    if (user?.role === "CUSTOMER") {
      navigate("/customer/dashboard");
      return;
    }

    if (!user) {
      navigate("/register");
      return;
    }

    setSearchMessage(`Please use your ${user.role.toLowerCase()} dashboard to search and book workers.`);
  };

  const selectCategory = (categoryName) => {
    setService(categoryName);
    setSearchMessage("");
    document.getElementById("search")?.scrollIntoView({
      behavior: "smooth",
    });
  };

  return (
    <main className="workmate-home">
      {/* HERO SECTION WITH BACKGROUND IMAGE & GRADIENT */}
      <section className="wm-hero" id="search">
        <div className="hero-bg-overlay"></div>
        <div className="hero-glow hero-glow-one"></div>
        <div className="hero-glow hero-glow-two"></div>

        <div className="container position-relative">
          <div className="row align-items-center gy-5">
            <div className="col-lg-7">
              <div className="hero-content">
                <div className="hero-badge">
                  <span className="pulse-dot"></span>
                  <span>VERIFIED LOCAL SERVICE EXPERTS</span>
                </div>

                <h1>
                  Expert Hands for Every Job.
                  <br />
                  <span className="gradient-text">Right at Your Doorstep.</span>
                </h1>

                <p className="hero-subtitle">
                  Connect instantly with approved electricians, plumbers, carpenters, and technicians near your GPS coordinates. Live worker tracking, transparent pricing, and instant booking.
                </p>

                {/* SEARCH FORM */}
                <form className="hero-search" onSubmit={handleSearch}>
                  <div className="search-field">
                    <i className="bi bi-geo-alt-fill text-danger"></i>
                    <input
                      type="text"
                      placeholder="Enter your location or locality"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      aria-label="Your location"
                    />
                  </div>

                  <div className="search-divider"></div>

                  <div className="search-field">
                    <i className="bi bi-grid-fill text-primary"></i>
                    <select
                      value={service}
                      onChange={(e) => setService(e.target.value)}
                      aria-label="Select service"
                    >
                      <option value="">Select Service Needed</option>
                      {categories.map((item) => (
                        <option key={item.id} value={item.name}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button type="submit" className="search-button">
                    <i className="bi bi-search"></i>
                    <span>Find Pros</span>
                  </button>
                </form>

                {searchMessage && (
                  <div className="search-feedback" role="status">
                    <i className="bi bi-info-circle me-2"></i>
                    {searchMessage}
                  </div>
                )}

                <div className="hero-trust">
                  <span>
                    <i className="bi bi-patch-check-fill text-primary"></i>
                    100% Verified Profiles
                  </span>
                  <span>
                    <i className="bi bi-geo-alt-fill text-danger"></i>
                    Live GPS Tracking
                  </span>
                  <span>
                    <i className="bi bi-cash-stack text-success"></i>
                    COD & Online Payment
                  </span>
                  <span>
                    <i className="bi bi-star-fill text-warning"></i>
                    4.9 / 5 Rating
                  </span>
                </div>
              </div>
            </div>

            <div className="col-lg-5">
              <div className="hero-art">
                <div className="orbit orbit-one"></div>
                <div className="orbit orbit-two"></div>

                <div className="main-visual">
                  <div className="visual-avatar">
                    <img
                      src="https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=300&q=80"
                      alt="Verified Technician"
                    />
                    <span className="visual-badge">
                      <i className="bi bi-patch-check-fill"></i>
                    </span>
                  </div>
                  <h3>Verified Pro</h3>
                  <div className="d-flex align-items-center gap-1 text-warning small my-1">
                    <i className="bi bi-star-fill"></i>
                    <i className="bi bi-star-fill"></i>
                    <i className="bi bi-star-fill"></i>
                    <i className="bi bi-star-fill"></i>
                    <i className="bi bi-star-fill"></i>
                    <strong className="text-dark ms-1">4.9</strong>
                  </div>
                  <p>Ready to service near you</p>
                </div>

                <div className="floating-card floating-card-one">
                  <span className="floating-icon purple">
                    <i className="bi bi-lightning-charge-fill"></i>
                  </span>
                  <div>
                    <strong>Electrician Arrived</strong>
                    <small className="text-success"><i className="bi bi-check-circle-fill me-1"></i>On Job</small>
                  </div>
                </div>

                <div className="floating-card floating-card-two">
                  <span className="floating-icon green">
                    <i className="bi bi-shield-check"></i>
                  </span>
                  <div>
                    <strong>Identity Approved</strong>
                    <small className="text-muted">Admin Verified</small>
                  </div>
                </div>

                <div className="floating-card floating-card-three">
                  <span className="floating-icon blue">
                    <i className="bi bi-geo-alt-fill"></i>
                  </span>
                  <div>
                    <strong>Live GPS Map</strong>
                    <small className="text-primary">8 mins away</small>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* STATS STRIP SECTION WITH BACKGROUND PATTERN */}
      <section className="wm-stats-strip">
        <div className="container">
          <div className="row g-4">
            <div className="col-6 col-md-3">
              <div className="stat-strip-box">
                <div className="stat-icon-wrap indigo">
                  <i className="bi bi-people-fill"></i>
                </div>
                <h3>2,500+</h3>
                <p>Verified Workers</p>
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="stat-strip-box">
                <div className="stat-icon-wrap emerald">
                  <i className="bi bi-check2-circle"></i>
                </div>
                <h3>15,000+</h3>
                <p>Completed Bookings</p>
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="stat-strip-box">
                <div className="stat-icon-wrap amber">
                  <i className="bi bi-star-fill"></i>
                </div>
                <h3>4.9 / 5.0</h3>
                <p>Customer Rating</p>
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="stat-strip-box">
                <div className="stat-icon-wrap sky">
                  <i className="bi bi-shield-lock-fill"></i>
                </div>
                <h3>100%</h3>
                <p>Secure & Safe</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* POPULAR SERVICES SECTION WITH SERVICE PHOTOS */}
      <section className="wm-section services-section" id="services">
        <div className="container">
          <div className="section-top">
            <div>
              <span className="section-eyebrow">BROWSE SPECIALIZATIONS</span>
              <h2>
                Popular Services for <span className="gradient-text">Your Home & Work</span>
              </h2>
              <p>Explore high-rated service categories provided by background-verified local experts.</p>
            </div>

            <button
              type="button"
              className="outline-action"
              onClick={() => setShowAll(!showAll)}
            >
              {showAll ? "Show Less" : "View All Services"}
              <i className={`bi ${showAll ? "bi-arrow-up" : "bi-arrow-right"}`}></i>
            </button>
          </div>

          <div className="row g-4">
            {visibleCategories.map((category) => (
              <div className="col-12 col-sm-6 col-md-4 col-lg-3" key={category.id}>
                <div
                  className={`wm-service-card ${service === category.name ? "selected" : ""}`}
                  onClick={() => selectCategory(category.name)}
                >
                  <div className="service-card-media">
                    <img src={category.image} alt={category.name} loading="lazy" />
                    <span className="service-tag">{category.tag}</span>
                    <div
                      className="category-icon"
                      style={{ "--category-color": category.color }}
                    >
                      <i className={`bi ${category.icon}`}></i>
                    </div>
                  </div>

                  <div className="service-card-body">
                    <h3>{category.name}</h3>
                    <p>{category.description}</p>
                    <div className="service-card-footer">
                      <span className="book-link">
                        Book Service <i className="bi bi-arrow-right"></i>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* WHY CHOOSE WORKMATE FEATURE SECTION */}
      <section className="wm-section why-choose-section">
        <div className="container">
          <div className="center-heading">
            <span className="section-eyebrow">PLATFORM ADVANTAGES</span>
            <h2>
              Why Homeowners Choose <span className="gradient-text">WorkMate</span>
            </h2>
            <p>Built with enterprise technology to deliver reliability, safety, and speed.</p>
          </div>

          <div className="row g-4">
            <div className="col-md-6 col-lg-3">
              <div className="feature-card">
                <div className="feature-icon-box bg-primary-subtle text-primary">
                  <i className="bi bi-geo-alt-fill"></i>
                </div>
                <h4>Live GPS Tracking</h4>
                <p>Track the worker's journey in real time with interactive Leaflet map coordinates and live ETA.</p>
              </div>
            </div>

            <div className="col-md-6 col-lg-3">
              <div className="feature-card">
                <div className="feature-icon-box bg-success-subtle text-success">
                  <i className="bi bi-patch-check-fill"></i>
                </div>
                <h4>Admin Verified Only</h4>
                <p>Every professional goes through strict admin verification before going online or accepting requests.</p>
              </div>
            </div>

            <div className="col-md-6 col-lg-3">
              <div className="feature-card">
                <div className="feature-icon-box bg-warning-subtle text-warning">
                  <i className="bi bi-wallet2"></i>
                </div>
                <h4>COD or Pay Online</h4>
                <p>Transparent rates with your choice of Cash on Delivery or instant card and UPI payments.</p>
              </div>
            </div>

            <div className="col-md-6 col-lg-3">
              <div className="feature-card">
                <div className="feature-icon-box bg-info-subtle text-info">
                  <i className="bi bi-shield-check"></i>
                </div>
                <h4>Dispute Redressal</h4>
                <p>Dedicated customer grievance redressal with platform admin review and refund management.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="wm-section steps-section" id="how-it-works">
        <div className="container">
          <div className="center-heading">
            <span className="section-eyebrow">3 SIMPLE STEPS</span>
            <h2>
              How <span className="gradient-text">WorkMate Works</span>
            </h2>
            <p>From request to job completion in three straightforward steps.</p>
          </div>

          <div className="row g-4">
            {[
              {
                number: "01",
                icon: "bi-search",
                title: "Find a Nearby Pro",
                description:
                  "Select your service category and share your GPS location to view verified professionals within your area.",
              },
              {
                number: "02",
                icon: "bi-calendar2-check",
                title: "Book & Choose Payment",
                description:
                  "Enter your address, describe the issue, and pick Cash on Delivery or Secure Online Checkout.",
              },
              {
                number: "03",
                icon: "bi-check2-circle",
                title: "Track & Review",
                description:
                  "Follow your technician's live route on the map, get the job done, and leave a verified review.",
              },
            ].map((step) => (
              <div className="col-md-4" key={step.number}>
                <div className="step-card">
                  <span className="step-number">{step.number}</span>
                  <div className="step-icon">
                    <i className={`bi ${step.icon}`}></i>
                  </div>
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* VERIFIED CUSTOMER REVIEWS / TESTIMONIALS */}
      <section className="wm-section testimonials-section">
        <div className="container">
          <div className="center-heading">
            <span className="section-eyebrow">REAL EXPERIENCES</span>
            <h2>
              Loved by <span className="gradient-text">12,000+ Happy Customers</span>
            </h2>
            <p>See why homeowners trust WorkMate professionals for repairs and maintenance.</p>
          </div>

          <div className="row g-4">
            {[
              {
                name: "Priya Sharma",
                city: "Mumbai, MH",
                role: "Electrical & Inverter Repair",
                avatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80",
                comment: "The electrician arrived in under 25 minutes! Extremely polite, fixed our tripped main board, and live GPS tracking gave me complete peace of mind.",
                rating: 5,
              },
              {
                name: "Rahul Verma",
                city: "Bengaluru, KA",
                role: "Plumbing & Tap Fixtures",
                avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80",
                comment: "WorkMate's pricing is completely upfront. No unexpected hidden charges. The plumber had genuine replacement pipes and finished the leak repair seamlessly.",
                rating: 5,
              },
              {
                name: "Ananya Iyer",
                city: "Pune, MH",
                role: "Carpentry & Custom Shelves",
                avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80",
                comment: "The carpenter was true master of his craft. He fixed our damaged wooden cabinet and fitted new door hinges flawlessly. Verified profiles make all the difference!",
                rating: 5,
              },
            ].map((review, idx) => (
              <div className="col-md-4" key={idx}>
                <div className="testimonial-card">
                  <div className="d-flex align-items-center gap-1 text-warning mb-3">
                    {[...Array(review.rating)].map((_, i) => (
                      <i key={i} className="bi bi-star-fill"></i>
                    ))}
                  </div>
                  <p className="testimonial-text">"{review.comment}"</p>
                  <div className="testimonial-author">
                    <img src={review.avatar} alt={review.name} className="author-avatar" />
                    <div>
                      <h5 className="mb-0">{review.name}</h5>
                      <small className="text-muted">{review.role} • {review.city}</small>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* BECOME A WORKER CTA WITH BACKGROUND IMAGE */}
      <section className="cta-section">
        <div className="container">
          <div className="cta-box">
            <div className="cta-bg-image"></div>
            <div className="cta-glow"></div>

            <div className="cta-content">
              <span className="section-eyebrow">JOIN AS A PROFESSIONAL</span>
              <h2>
                Are You a Skilled Specialist?{" "}
                <span>Grow Your Business on WorkMate.</span>
              </h2>
              <p>
                Join thousands of verified electricians, plumbers, carpenters, and technicians. Receive direct booking requests, track earnings in real time, and get paid with zero delays.
              </p>

              <div className="d-flex gap-3 flex-wrap">
                <Link to="/register" className="cta-button">
                  <i className="bi bi-briefcase-fill me-1"></i> Register as Worker
                </Link>
                <Link to="/login" className="cta-button-secondary">
                  Worker Login
                </Link>
              </div>
            </div>

            <div className="cta-decoration">
              <i className="bi bi-tools"></i>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

export default Home;
