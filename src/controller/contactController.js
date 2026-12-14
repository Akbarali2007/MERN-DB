import ContactMessage from "../models/Contact.js";

// GET /api/contact/info — Public contact page info & trust strip data
export async function getContactInfo(req, res) {
  try {
    return res.status(200).json({
      success: true,
      data: {
        heading: "Contact Us",
        details: [
          {
            id: "phone",
            type: "phone",
            label: "Phone",
            value: "+1 (555) 019-2834",
            href: "tel:+15550192834",
          },
          {
            id: "email",
            type: "email",
            label: "Email",
            value: "support@lumiere.com",
            href: "mailto:support@lumiere.com",
          },
          {
            id: "boutique",
            type: "location",
            label: "Flagship Boutique",
            lines: ["123 Fashion Blvd, Suite 400,", "New York, NY 10001"],
          },
          {
            id: "hours",
            type: "hours",
            label: "Support Hours",
            lines: ["Mon - Sat: 9:00 AM - 6:00 PM"],
          },
        ],
        boutique: {
          image: "/about/boutique-bag.jpg",
          alt: "Lumière Bags & Fashion",
          brandName: "Lumière",
          tagline: "BAGS & FASHION",
        },
        map: {
          label: "New York, NY 10001",
        },
        liveChat: {
          label: "Chat with Us Live",
          availability: "(24/7 online support)",
        },
        form: {
          title: "Send Us a Message",
          submitLabel: "Send Message",
        },
        trustFeatures: [
          {
            id: "shipping",
            iconKey: "shipping",
            title: "Free Shipping",
            subtitle: "On orders over $50",
          },
          {
            id: "returns",
            iconKey: "returns",
            title: "Easy Returns",
            subtitle: "Within 7 Days",
          },
          {
            id: "payment",
            iconKey: "payment",
            title: "Secure Payment",
            subtitle: "100% Protected",
          },
          {
            id: "support",
            iconKey: "support",
            title: "24/7 Support",
            subtitle: "We're here to help",
          },
        ],
      },
    });
  } catch (error) {
    console.error("Get Contact Info Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load contact information.",
    });
  }
}

// POST /api/contact — Public contact form submission
export async function createContactMessage(req, res) {
  try {
    const { fullName, email, subjectOrOrder, message } = req.sanitizedContact;

    const savedMessage = await ContactMessage.create({
      fullName,
      email,
      subjectOrOrder,
      message,
      ipAddress: req.clientIp || "",
    });

    return res.status(201).json({
      success: true,
      message: "Thank you! Your message has been sent to Lumière support.",
      data: {
        id: savedMessage._id,
        fullName: savedMessage.fullName,
        email: savedMessage.email,
        subjectOrOrder: savedMessage.subjectOrOrder,
        status: savedMessage.status,
        createdAt: savedMessage.createdAt,
      },
    });
  } catch (error) {
    console.error("Create Contact Message Error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to send your message right now. Please try again later.",
    });
  }
}

// GET /api/contact — Admin: Get all contact messages
export async function getContactMessages(req, res) {
  try {
    const { status } = req.query;
    const filter = {};

    if (status && ["new", "in_review", "resolved"].includes(status)) {
      filter.status = status;
    }

    const messages = await ContactMessage.find(filter)
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: messages.length,
      data: messages,
    });
  } catch (error) {
    console.error("Get Contact Messages Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch contact messages.",
    });
  }
}

// PATCH /api/contact/:id/status — Admin: Update message status
export async function updateContactStatus(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!["new", "in_review", "resolved"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status value.",
      });
    }

    const updated = await ContactMessage.findByIdAndUpdate(
      id,
      { status },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Message not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Status updated.",
      data: updated,
    });
  } catch (error) {
    console.error("Update Contact Status Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update status.",
    });
  }
}

// DELETE /api/contact/:id — Admin: Delete a message
export async function deleteContactMessage(req, res) {
  try {
    const { id } = req.params;
    const deleted = await ContactMessage.findByIdAndDelete(id);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Message not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Message deleted successfully.",
    });
  } catch (error) {
    console.error("Delete Contact Message Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete message.",
    });
  }
}