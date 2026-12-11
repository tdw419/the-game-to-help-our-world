# Spec-Driven Development Commands

This project uses Spec-Kit for Spec-Driven Development methodology. Use these slash commands for structured development:

## Slash Commands

### `/constitution`
Create or update project governing principles and development guidelines.

> Create principles focused on gamification ethics, privacy-first data handling, progressive decentralization, and community-driven governance. Include guidelines for mobile-first development and P2P network reliability.

### `/specify`
Define what you want to build (requirements and user stories). Focus on **what** and **why**, not tech stack.

> Build a progressive gamified platform called "The Game to Help Our World" that incentivizes real-world positive actions through a point-based reward system. Users advance through levels: AI training → community chat → random chat → developer access. The platform crowdsources rules for positive actions and uses privacy-first data collection.

### `/clarify`
Clarify underspecified areas. Must run before `/plan` unless explicitly skipped.

### `/plan`
Create technical implementation plans with chosen tech stack. Run after `/specify` and `/clarify`.

> Progressive Web App using React/TypeScript, Node.js backend, PostgreSQL for data, WebRTC for P2P, and tiered deployment (Web → Hosted → Personal instances). Privacy-first with client-side data redaction.

### `/tasks`
Generate actionable task lists for implementation. Run after `/plan`.

### `/analyze`
Cross-artifact consistency & coverage analysis. Run after `/tasks`, before `/implement`.

### `/implement`
Execute all tasks to build the feature according to the plan.

## Workflow

1. `/constitution` → Set foundational principles
2. `/specify` → Define requirements and user stories
3. `/clarify` → Resolve ambiguities
4. `/plan` → Create technical implementation plan
5. `/tasks` → Break down into actionable items
6. `/analyze` → Validate consistency
7. `/implement` → Execute implementation

## Project Structure
- `memory/constitution.md` - Project principles and governance
- `specs/` - Feature specifications and implementation plans
- `templates/` - SDD methodology templates
- `scripts/` - Automation and setup scripts