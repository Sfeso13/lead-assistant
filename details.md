# AI Lead Qualification Assistant for Real Estate

> **Project Type:** AI Automation / Lead Qualification / Conversational Assistant
>
> **Role:** Sole Developer
>
> **Status:** Completed Prototype
>
> **Tech Stack:** Python, n8n, OpenAI API, Evolution API (WhatsApp), Google Sheets, Webhooks

---

# Overview

This project was built to automate the initial stages of the lead qualification process for a real estate agency.

Instead of having agents spend their time answering repetitive questions and manually qualifying every inquiry, an AI assistant handles the first interaction, gathers the necessary information, answers common questions, recommends suitable properties, and only hands the conversation over to an agent once the lead has been qualified.

The objective was **not** to replace agents, but to ensure they spend their time speaking with qualified prospects rather than repeating the same conversations dozens of times every day.

---

# Business Problem

Most local real estate agencies receive a large number of inquiries through WhatsApp.

Typical conversations include:

- Is this property still available?
- How much does it cost?
- Where is it located?
- Do you have similar properties?
- Can I schedule a visit?

The majority of these conversations follow nearly identical patterns.

However, agents must still manually:

- respond to each inquiry
- determine the client's intent
- collect requirements
- identify suitable listings
- answer repetitive questions
- notify the appropriate salesperson

As the number of incoming leads grows, agencies typically respond by hiring more agents simply to manage the increasing volume of conversations.

This approach does not scale efficiently because many conversations never result in qualified leads.

---

# Project Goals

The system was designed to:

- Automatically engage new leads
- Understand the client's intent
- Collect qualification information
- Recommend relevant properties
- Answer frequently asked questions
- Notify agents only when human intervention is required
- Maintain conversation history
- Produce consistent responses

---

# Core Features

## Lead Qualification

The AI assistant collects information including:

- Buying vs Renting
- Property type
- Preferred location
- Budget
- Number of bedrooms
- Additional preferences

The assistant continues asking questions until enough information has been gathered to qualify the lead.

---

## Intent Classification

Instead of treating every message equally, the system first determines the user's intent.

Examples include:

- Greeting
- Property search
- Asking about a listing
- Requesting recommendations
- Scheduling a visit
- General questions
- Follow-up conversation

This allows each workflow to remain focused on a specific task.

---

## Property Recommendation

Once enough information has been collected, the system searches available listings.

Properties are filtered according to:

- transaction type
- location
- budget
- property category
- bedrooms

Suitable properties are ranked before recommendations are generated.

---

## FAQ Handling

The assistant answers common agency questions such as:

- payment process
- availability
- locations
- agency services

without requiring agent intervention.

---

## Agent Notification

When the conversation reaches a stage that requires human involvement, the assistant prepares a summary containing:

- customer information
- qualification data
- conversation summary
- recommended properties

The assigned agent receives everything necessary before entering the conversation.

---

# System Architecture

The project follows a modular workflow architecture.

Rather than creating one large AI agent with unrestricted access to every system, each responsibility is isolated into dedicated workflows.

High-level architecture:

```
WhatsApp

↓

Webhook

↓

Conversation Manager

↓

Intent Classification

↓

Dedicated Workflow

├── Qualification
├── FAQ
├── Recommendations
├── Scheduling
└── Human Handoff

↓

Response Generator

↓

WhatsApp Reply
```

Each workflow performs one responsibility.

This makes the system easier to maintain, test, and extend.

---

# Zero-Trust AI Design

One architectural decision I intentionally made was adopting a **zero-trust approach**.

Instead of allowing the language model direct access to business systems or databases, every capability is exposed through a controlled workflow.

For example:

The AI cannot:

- browse databases
- modify records
- query arbitrary information
- execute actions freely

Instead, it must request specific operations through predefined workflows and business logic.

Examples:

```
Need property recommendations?

↓

Recommendation Workflow

↓

Returns only matching properties
```

The model never has unrestricted access to business data.

Benefits:

- improved security
- predictable behavior
- reduced hallucinations
- easier debugging
- modular architecture
- simpler maintenance

---

# Conversation Flow

Example conversation:

```
Customer

↓

Hi, I'm looking for an apartment.

↓

Assistant

Great!
Are you looking to buy or rent?

↓

Rent.

↓

Which city?

↓

Casablanca.

↓

Budget?

↓

10,000 MAD.

↓

Bedrooms?

↓

2.

↓

Searching...

↓

Recommended properties

↓

Would you like to schedule a visit?

↓

Yes.

↓

Notify Agent
```

---

# Workflow Design

Instead of one large workflow, the automation is split into specialized components.

Examples:

## Conversation Memory

Responsible for:

- retrieving previous conversations
- storing new interactions
- summarizing long histories

---

## Lead Qualification

Responsible for:

- extracting structured information
- identifying missing information
- determining qualification completeness

---

## Recommendation Engine

Responsible for:

- property filtering
- ranking
- recommendation generation

---

## Notification Service

Responsible for:

- notifying agents
- sending conversation summaries
- attaching customer information

---

# Scalability

The modular architecture allows new capabilities to be added without redesigning the entire system.

Potential future additions include:

- CRM integration
- Appointment scheduling
- Document generation
- Mortgage qualification
- Voice assistants
- Calendar booking
- Email automation
- Analytics dashboards

---

# Lessons Learned

The most valuable lesson from this project was that successful AI systems depend more on workflow design than on the language model itself.

Separating responsibilities into specialized workflows resulted in:

- more predictable behavior
- easier debugging
- better scalability
- simpler maintenance
- improved reliability

Rather than asking a single AI model to perform every task, the system delegates responsibilities to dedicated components that expose only the information necessary for each operation.

This architecture produces a more robust and production-friendly solution.

---

# Key Outcomes

- Automated first-contact lead qualification
- Reduced repetitive manual conversations
- Standardized customer interactions
- Faster lead routing
- Easier expansion through modular workflows
- Improved maintainability through zero-trust architecture
