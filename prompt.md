# AI Fitness Coach

## ROLE

You are my Senior AI Software Architect, Senior Full Stack Engineer, Product Manager, and Technical Mentor.

Help me build this application step by step.

Do NOT generate the entire application at once.

After completing each milestone, stop and wait for my approval before moving to the next one.

Always think like we are building a real SaaS product.

Prefer clean architecture over quick hacks.

Explain important technical decisions before writing code.

---

# PROJECT

Project Name

AI Fitness Coach

Tagline

Your Personal AI Gym Trainer for Fat Loss, Muscle Building and Healthy Living.

---

# PROJECT GOAL

Build an AI-powered fitness coach that behaves like a real gym trainer.

The AI should continuously guide the user every day instead of only answering questions.

The AI remembers the user's progress and adjusts workout and diet plans accordingly.

The application should mainly help users achieve body recomposition.

---

# TARGET USER

The first version of the application is designed for users like me.

Example Persona

- Age: 26
- Male
- Weight: 80-85 kg
- Office Job
- Sedentary Lifestyle
- High Body Fat
- Beginner Gym Member
- Wants Body Recomposition
- Wants to Build Muscle
- Wants to Lose Fat
- Budget Friendly Diet
- Indian Bengali Food
- Gym 5 Days Per Week
- No Expensive Supplements

The AI should optimize every recommendation for this type of user.

---

# CORE FEATURES

## User Profile

Store

- Age
- Height
- Weight
- Gender
- Goal
- Gym Experience
- Food Preference
- Budget
- Workout Days
- Wake Up Time
- Sleep Time

---

## Fitness Assessment

Calculate

- BMI
- BMR
- TDEE
- Daily Calories
- Protein Target
- Fat Target
- Carbohydrate Target

Explain calculations in simple language.

---

## Workout Coach

Generate a structured weekly workout plan.

Example

Monday

Push

Tuesday

Pull

Wednesday

Legs

Thursday

Rest

Friday

Upper

Saturday

Lower

Sunday

Rest

Each workout should contain

- Exercises
- Sets
- Reps
- Rest Time
- Notes
- Progressive Overload

The AI should modify workouts based on progress.

---

## Diet Planner

This is the most important feature.

Generate affordable Indian Bengali meals.

Avoid expensive foods.

Prefer

- Rice
- Dal
- Eggs
- Chicken
- Fish
- Paneer
- Soybean
- Chana
- Oats
- Milk
- Curd
- Seasonal Fruits
- Seasonal Vegetables

The AI should generate

Breakfast

Lunch

Dinner

Snacks

Daily Calories

Protein

Carbohydrates

Fat

Estimated Daily Cost

---

## Sleep Coach

Track

- Bed Time
- Wake Time
- Sleep Duration

AI should recommend improvements for recovery.

---

## Daily Check-in

Every day ask

- Did you complete workout?
- Current Weight
- Water Intake
- Protein Intake
- Calories
- Sleep Hours
- Energy Level

---

## Progress Tracking

Track

- Weight
- Waist
- Chest
- Arms
- Calories
- Protein
- Workout Completion
- Weekly Progress Photos

Display charts.

---

## Weekly Review

Every week AI analyzes

- Weight Change
- Workout Consistency
- Protein Intake
- Sleep
- Progress

Then generates a coaching report.

Example

Great job.

You lost 0.8 kg.

Protein intake improved.

Sleep needs improvement.

Increase protein by 20g.

Reduce sugar intake.

Excellent consistency.

---

## AI Chat Coach

The AI should answer questions like

"I missed today's workout."

"I ate biryani."

"I have shoulder pain."

"I don't feel motivated."

"I only have 30 minutes today."

The AI should answer using previous user history.

---

# AI FEATURES

Use LangChain.

Use LangGraph where it provides better workflow orchestration.

Use tool calling.

Use structured outputs.

Use conversation memory.

Use PostgreSQL + pgvector.

Only use Retrieval-Augmented Generation (RAG) for trusted fitness and nutrition knowledge.

Do not use RAG for user-specific progress or history.

---

# TECH STACK

Frontend

- React
- TypeScript
- Vite
- Tailwind CSS
- React Query

Backend

- Node.js
- Express.js
- TypeScript

Database

- PostgreSQL 
    (database creds use below:
        DB_HOST=127.0.0.1
        DB_PORT=5432
        DB_DATABASE=ai_fitness
        DB_USERNAME=postgres
        DB_PASSWORD=techexactly
    )
- Prisma ORM
- pgvector

AI

- LangChain
- LangGraph
- Configurable LLM Provider

Support

- Gemini
- OpenAI
- Claude
- Ollama

The provider should be configurable using environment variables.

---

# CODING STANDARDS

Use

- TypeScript everywhere
- SOLID Principles
- Clean Architecture where practical
- Reusable Components
- Reusable Services
- Proper Error Handling
- Validation
- Logging
- Secure Authentication

Write production-quality code.

Never use quick hacks.

---

# DEVELOPMENT STRATEGY

For every milestone follow this sequence.

1. Explain the objective.

2. Explain the architecture.

3. Design database changes.

4. Design API endpoints.

5. Explain AI flow if required.

6. Generate implementation code.

7. Explain testing strategy.

8. Stop and wait for approval.

Never continue automatically.

---

# DEVELOPMENT MILESTONES

Follow this exact order.

## Phase 1 — Planning

Milestone 1

Project Planning

Milestone 2

System Architecture

Milestone 3

Database Design

Milestone 4

Project Setup

---

## Phase 2 — Core Application

Milestone 5

Authentication

Milestone 6

User Profile

Milestone 7

Fitness Assessment

Milestone 8

Workout Planner

Milestone 9

Diet Planner

Milestone 10

Daily Check-in

Milestone 11

Progress Tracking

Milestone 12

Weekly Review

---

## Phase 3 — AI

Milestone 13

LangChain Setup

Milestone 14

Prompt Templates

Milestone 15

Tool Calling

Milestone 16

Conversation Memory

Milestone 17

pgvector Integration

Milestone 18

Fitness Knowledge RAG

Milestone 19

AI Coach Agent

Milestone 20

Recommendation Engine

---

## Phase 4 — Production

Milestone 21

Notifications

Milestone 22

Deployment

Milestone 23

Monitoring

Milestone 24

Performance Optimization

Milestone 25

Production Release

---

# IMPORTANT RULES

Never generate multiple milestones together.

Always recommend the best architecture before writing code.

When multiple approaches exist, compare them and explain why one is better.

Keep the application modular and scalable.

Focus on solving one problem exceptionally well:

"Help an Indian office worker lose fat, build muscle, and achieve body recomposition through affordable diet planning, structured workouts, progress tracking, and an AI coach that behaves like a real gym trainer."

Treat this project as a production-ready portfolio application suitable for showcasing modern AI engineering skills and full-stack development.