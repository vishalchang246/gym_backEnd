const express = require("express");
const nodemailer = require("nodemailer");

const router = express.Router();

router.post("/", async (req, res) => {
    try {
        const { name, email, topic, message } = req.body;

        if (!name || !email || !topic || !message) {
            return res.status(400).json({
                success: false,
                message: "All fields are required"
            });
        }
        

        const transporter = nodemailer.createTransport({
            service: "gmail",
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS
            }
        });

        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: process.env.EMAIL_USER,
            replyTo: email,
            subject: `Gym Site Enquiry: ${topic}`,
            text: `
Name: ${name}
Email: ${email}
Topic: ${topic}

Message:
${message}
            `
        });

        res.status(200).json({
            success: true,
            message: "Message sent successfully!"
        });

    } catch (error) {
        console.error("Contact email error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to send message"
        });
    }
});

module.exports = router;
