import React, { useState, useRef, useEffect } from 'react';
import API from '../services/api';
import '../styles/ChatBot.css';

const DEFAULT_SUGGESTIONS = [
  '⚡ Electrical: Circuit tripped / sparking?',
  '🚰 Plumbing: Pipe leak under sink advice',
  '❄️ AC: Running but room not cooling',
  '🔨 Carpentry: Custom cabinet & repair costs',
  '📍 How does the 30 km local area limit work?',
  '💳 Payment gateway & Live Tracking guide',
];

const INITIAL_MESSAGE = {
  id: 1,
  sender: 'bot',
  text: (
    "Hello! 👋 I'm your **WorkMate AI Work Assistant**.\n\n" +
    "I'm here to help you with work-related questions, diagnostic troubleshooting (electrical, plumbing, AC, carpentry), cost estimates, our **30 km local area policy**, or navigating payments and live GPS tracking.\n\n" +
    "How can I help you today?"
  ),
  time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  suggestions: DEFAULT_SUGGESTIONS,
};

// Client-side fallback knowledge base if backend API is unreachable
const LOCAL_FALLBACKS = [
  {
    regex: /distance|30\s*km|radius|local|boundary|area/i,
    reply: (
      "📍 **WorkMate Local Area Policy (30 km Limit)**:\n\n" +
      "WorkMate is strictly based on local neighborhoods. You can only view and book verified professionals located within **30 km** of your current location.\n\n" +
      "• **Rapid Dispatch:** Ensures workers arrive in 20–35 minutes.\n" +
      "• **How to use:** Enable GPS on your dashboard, and workers within 30 km will be displayed with real-time distance in kilometers."
    ),
    suggestions: ['How to book a worker?', 'How does tracking work?', 'Payment options'],
  },
  {
    regex: /electric|spark|breaker|mcb|trip|switch|shock|wiring/i,
    reply: (
      "⚡ **Electrical Safety & Guidance**:\n\n" +
      "⚠️ **Safety Warning:** If an outlet is sparking or you smell burning insulation, switch off the **Main MCB** immediately.\n\n" +
      "• **Common Cause:** Heavy load from geysers/heaters or short-circuited socket terminals.\n" +
      "• **Average Cost:** Standard electrician visits start from ₹199–₹299/hr.\n" +
      "• **Recommendation:** Book an approved WorkMate electrician within your 30 km area for safe diagnosis."
    ),
    suggestions: ['Book Electrician', 'What is the 30km limit?', 'Payment methods'],
  },
  {
    regex: /plumb|water|leak|pipe|tap|drain|clog|sink|flush/i,
    reply: (
      "🚰 **Plumbing Assistance**:\n\n" +
      "1. **Shut Off Valve:** Turn off the localized angle cock under the sink or the main overhead tank valve to stop water damage.\n" +
      "2. **Clogged Drains:** Use a rubber plunger with warm water. Do not pour concentrated acid which damages PVC pipe joints.\n" +
      "• **Hourly Rate:** Plumbers on WorkMate typically charge ₹199–₹349/hr.\n" +
      "• **Find Local Pros:** Search by 'Plumbing' to view available plumbers within 30 km."
    ),
    suggestions: ['Find Plumbers Nearby', 'Payment options', 'Track worker location'],
  },
  {
    regex: /ac|air condition|cool|cooling|gas|filter|compressor/i,
    reply: (
      "❄️ **AC Cooling & Repair Diagnostics**:\n\n" +
      "• **AC running but no cooling?**\n" +
      "  1. Dusty indoor filters restrict air exchange—rinse with clean water.\n" +
      "  2. Check outdoor condenser airflow.\n" +
      "  3. Ice on copper tubes indicates refrigerant gas leakage or coil blockage.\n" +
      "• **Estimated Service:** ₹399–₹599 for deep jet-pump servicing."
    ),
    suggestions: ['Book AC Service', 'Check 30km area', 'Payment gateway guide'],
  },
  {
    regex: /carpent|wood|door|hinge|furniture|lock|cabinet/i,
    reply: (
      "🔨 **Carpentry Advice**:\n\n" +
      "• **Sticky Doors:** Usually caused by seasonal humidity. Sanding or planer shaving solves it.\n" +
      "• **Wobbly Cabinets:** Soft-close hydraulic hinges and dowel reinforcement provide long-term stability.\n" +
      "• **Rates:** Skilled carpenters charge ₹249–₹399/hr."
    ),
    suggestions: ['Find a Carpenter', 'Painting advice', 'How to book'],
  },
  {
    regex: /pay|payment|gateway|upi|card|cod|cash/i,
    reply: (
      "💳 **Payment Gateway & COD Options**:\n\n" +
      "• **Online Gateway:** Pay securely with Cards (Visa/MasterCard/RuPay), UPI (Google Pay, PhonePe, Paytm), or Net Banking.\n" +
      "• **Cash on Delivery (COD):** Pay the worker directly upon job completion.\n" +
      "• **When to pay:** You can pay online when placing the booking, or choose COD and pay after inspecting the completed service."
    ),
    suggestions: ['How does tracking work?', '30km local area rule', 'Emergency plumbing'],
  },
  {
    regex: /track|gps|location|route|map|arrival|eta|accept/i,
    reply: (
      "🗺️ **Live Worker Tracking Explained**:\n\n" +
      "• **When it activates:** As soon as the assigned worker **accepts your booking**.\n" +
      "• **How to open:** In your 'My Bookings' tab, click **'Live Tracking'**.\n" +
      "• **Information shown:** Worker's live GPS coordinates, dynamic route line to your address, distance in kilometers, and estimated time of arrival (ETA in minutes)."
    ),
    suggestions: ['Book a worker nearby', '30km local policy', 'Payment options'],
  },
];

export default function AIChatBot({ onSelectService, onOpenFindWorkers }) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen, isTyping]);

  const handleSend = async (textToSend) => {
    const query = (textToSend || input).trim();
    if (!query) return;

    const userMsg = {
      id: Date.now(),
      sender: 'user',
      text: query,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    try {
      // Try backend AI Assistant API
      const res = await API.post('bookings/ai-assistant/', { message: query });
      const replyData = res.data;

      setTimeout(() => {
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now() + 1,
            sender: 'bot',
            text: replyData.reply,
            suggestions: replyData.suggestions || DEFAULT_SUGGESTIONS,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        setIsTyping(false);
      }, 500);
    } catch {
      // Offline / network fallback to smart local knowledge base
      let matchedReply = null;
      let matchedSuggestions = DEFAULT_SUGGESTIONS;

      for (const item of LOCAL_FALLBACKS) {
        if (item.regex.test(query)) {
          matchedReply = item.reply;
          matchedSuggestions = item.suggestions;
          break;
        }
      }

      if (!matchedReply) {
        matchedReply = (
          `I understand you're asking about: *"${query}"*\n\n` +
          "Here is what I recommend:\n\n" +
          "• **Local Area Service:** WorkMate connects you with verified service specialists located strictly within your **30 km local boundary**.\n" +
          "• **Safety & Precision:** For repairs involving wiring, pipe leakages, or structural woodwork, have an approved professional inspect it firsthand.\n" +
          "• **Booking:** You can book an approved specialist directly from your dashboard with Cash on Delivery or Secure Online Gateway payment, and track their live GPS location once accepted."
        );
        matchedSuggestions = [
          'Find 30km Local Workers',
          '⚡ Electrical troubleshooting',
          '🚰 Plumbing leak advice',
          '💳 Payment & Live Tracking',
        ];
      }

      setTimeout(() => {
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now() + 1,
            sender: 'bot',
            text: matchedReply,
            suggestions: matchedSuggestions,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        setIsTyping(false);
      }, 600);
    }
  };

  const handleChipClick = (suggestion) => {
    if (suggestion === 'Find Nearby Workers' || suggestion === 'Find 30km Local Workers') {
      if (onOpenFindWorkers) onOpenFindWorkers();
      setIsOpen(false);
      return;
    }
    if (suggestion.includes('Electrician')) {
      if (onSelectService) onSelectService('Electrical');
      setIsOpen(false);
      return;
    }
    if (suggestion.includes('Plumber')) {
      if (onSelectService) onSelectService('Plumbing');
      setIsOpen(false);
      return;
    }
    handleSend(suggestion);
  };

  const clearChat = () => {
    setMessages([INITIAL_MESSAGE]);
  };

  // Basic formatting helper for bold text and bullet points
  const renderFormattedText = (text) => {
    if (typeof text !== 'string') return text;
    const lines = text.split('\n');
    return lines.map((line, idx) => {
      // Convert **text** to <strong>text</strong>
      const formattedLine = line.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
      return (
        <span
          key={idx}
          dangerouslySetInnerHTML={{ __html: formattedLine || '&nbsp;' }}
          style={{ display: 'block', minHeight: line ? 'auto' : '8px' }}
        />
      );
    });
  };

  return (
    <>
      {/* Floating Launcher Button */}
      {!isOpen && (
        <button
          type="button"
          className="wm-chatbot-launcher"
          onClick={() => setIsOpen(true)}
          aria-label="Open WorkMate AI Assistant"
        >
          <div className="launcher-avatar">
            <i className="bi bi-robot"></i>
            <span className="launcher-pulse"></span>
          </div>
          <span className="launcher-text">Ask AI Assistant</span>
        </button>
      )}

      {/* Chatbot Window */}
      {isOpen && (
        <div className="wm-chatbot-window">
          {/* Header */}
          <div className="wm-chat-header">
            <div className="chat-header-info">
              <div className="chat-bot-icon">
                <i className="bi bi-robot"></i>
              </div>
              <div>
                <h4 className="chat-header-title">
                  WorkMate AI <i className="bi bi-stars text-warning fs-6"></i>
                </h4>
                <span className="chat-online-badge">
                  <span className="chat-online-dot"></span> Online • Local 30km Expert
                </span>
              </div>
            </div>
            <div className="chat-header-actions">
              <button
                type="button"
                className="chat-header-btn"
                onClick={clearChat}
                title="Restart Chat"
              >
                <i className="bi bi-arrow-counterclockwise"></i>
              </button>
              <button
                type="button"
                className="chat-header-btn"
                onClick={() => setIsOpen(false)}
                title="Minimize Chat"
              >
                <i className="bi bi-x-lg"></i>
              </button>
            </div>
          </div>

          {/* Messages Body */}
          <div className="wm-chat-body">
            <div className="chat-welcome-banner">
              <i className="bi bi-info-circle-fill text-primary me-2"></i>
              <strong>WorkMate Smart Work Assistant:</strong> Ask questions about home repairs, estimates, troubleshooting, payment gateway, live GPS tracking, and our <strong>30 km local area boundary</strong>.
            </div>

            {messages.map((m) => (
              <div key={m.id} className={`chat-msg ${m.sender}`}>
                <div className="msg-avatar">
                  <i className={`bi ${m.sender === 'bot' ? 'bi-robot' : 'bi-person-fill'}`}></i>
                </div>
                <div className="msg-bubble">
                  <div className="msg-text">{renderFormattedText(m.text)}</div>
                  <span className="msg-time">{m.time}</span>

                  {/* Render Suggestion Chips for bot messages */}
                  {m.sender === 'bot' && m.suggestions && m.suggestions.length > 0 && (
                    <div className="chat-chips-container">
                      {m.suggestions.map((chip, i) => (
                        <button
                          key={i}
                          type="button"
                          className="chat-chip"
                          onClick={() => handleChipClick(chip)}
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="chat-msg bot">
                <div className="msg-avatar">
                  <i className="bi bi-robot"></i>
                </div>
                <div className="msg-bubble">
                  <div className="typing-dots">
                    <span className="typing-dot"></span>
                    <span className="typing-dot"></span>
                    <span className="typing-dot"></span>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Footer Input */}
          <div className="wm-chat-footer">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="chat-input-form"
            >
              <input
                type="text"
                className="chat-input-field"
                placeholder="Ask about repairs, estimates, 30km area..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />
              <button
                type="submit"
                className="chat-send-btn"
                disabled={!input.trim()}
                aria-label="Send message"
              >
                <i className="bi bi-send-fill"></i>
              </button>
            </form>
            <div className="chat-footer-badge">
              <i className="bi bi-shield-check me-1"></i>
              Local Area Powered (30 km Radius Protection)
            </div>
          </div>
        </div>
      )}
    </>
  );
}
