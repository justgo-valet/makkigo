# Design

## Source of truth
Active, 2026-10-16. Scope: merchant ticket editor and valet vehicle lists. References: original screens `21. 업체 관리자 - 티켓 추가.png` and `22. 업체 관리자 - 티켓 추가.png`, Figma nodes `188:584` and `288:464`, `docs/design/screens.md`, existing `TicketEditor` and shared `TicketRenderer`.

## Brand
Quiet, practical mobile utility. Retain Makkigo branding and existing header. Avoid additional panels or decorative labels.

## Product goals
Compose a ticket directly on its preview; keep free positioning, resizing, image uploads and saving. Match the reference's four silhouettes. Success: text editing never requires a separate field; preview and saved customer ticket share the same geometry.

## Personas and jobs
Merchant administrators create and revise the ticket shown to their customers, primarily on phones.

## Information architecture
`/tickets/new` and `/tickets/[ticketId]`: header, ticket management title, optional merchant selector, ticket canvas, contextual selection controls, four round tools or inline shape selector, bottom save action.

## Design principles
The ticket is the primary workspace. Keep text entry in place. Separate text selection from movement using a drag handle. Retain immutable legacy designs.

## Visual language
Surface #F7F9FC; primary #2170D6; text #03090F; secondary #717171; white #FFFFFF. Existing application typeface; 24px page title and 18px save label. Center a 300px-wide ticket: three portrait shapes use 5:7, the top/bottom-notched landscape shape uses 7:5. Four round outlined tools (66px, shrinking on narrow phones), a compact 80px shape strip, and a full-width 56px save button follow the source images. Use small shadows only to define the ticket edge.

## Components
Reuse AppHeader and TicketRenderer. InlineTicketText owns caret, plain-text paste and composition input. The editor exposes four new shapes; shared schema and renderer retain old presets for issued versions.

## Accessibility
Named tool buttons, visible keyboard focus, multiline textbox semantics, keyboard movement, labelled resize handles and font-size control, radio semantics for shapes, status and error announcements. Preserve native text selection and IME.

## Responsive behavior
Maintain a 300px maximum ticket width and shrink within narrow phones. Allow vertical scrolling when text selection controls or the keyboard consume space. Keep tools and save in normal document flow.

## Interaction states
New text is selected and focused on the canvas. Image upload and saving report busy state. Empty or over-limit text is validated before saving. Shape changes preserve content and do not save automatically. Upload failures retain the current composition.

## Content voice
Short Korean action labels: 글자 추가, 이미지 추가, 티켓 모양 선택, 티켓 저장. Keep implementation terms out of visible copy.

## Implementation constraints
React/Next.js, existing Tailwind tokens and shared schema. No new dependencies. Preserve legacy presets and normalized layer coordinates. Verify live text/caret, Korean composition, paste, drag/resize, save payload, and responsive geometry in a local browser, plus existing automated checks.

## Vehicle lists
Maintain the existing three-column image/plate lists for both active and completed vehicles. Follow `VehicleManagement`, `PickupResponseSheet` and application tokens: existing font, #F7F9FC surface, #2170D6 primary, #81A9DA secondary, #717171 muted text and 6px corner radii. Keep the header, notification banner, session order and confirmation flows unchanged.

Use equal-width cells, 8px column gaps and 12px row gaps. Fit car images within each cell without negative margins or overlap; align plates and status labels consistently. Requests use a light #FF7777 background and red border; preparation uses a light primary background and secondary border. Retain explicit time/status text and grayscale arrival/completed images. Keep completed vehicles quieter and separate the section with the existing blue rule. Preserve visible keyboard focus and plate-based button names. Do not add cards, action footers, counters or a different list layout.

Verify with existing tests, lint and typecheck. Browser checks should cover 320px and wider phone widths and all session states.

## Open questions
Landing publication: public domain, contact channel and business information remain unconfirmed. Owner: product/operations. Store links were supplied by the user. The draft makes no pricing, adoption or partner claims.

## Landing page
Draft, 2026-12-04. Scope: `apps/landing`, a public Korean service introduction independent of authenticated apps. Evidence: `docs/planning/overview.md`, existing brand SVG and documented service domains; visual reference https://www.sweedr.com/ inspected in desktop/mobile Chrome on 2026-12-04.

Brand naming: use **마끼고** for all Korean service-name copy, including metadata, image alternative text and accessible labels.

App downloads: the hero shows paired App Store/Google Play actions for 마끼고 (Apple ID 6831286845, Android com.makkigo.user), and the agent section shows the pair for 마끼고 파트너 (Apple ID 6831289732, Android com.makkigo.valetagent). The closing CTA links back to the customer download area to avoid duplicate badges. Preserve supplied store URLs and explicit accessible app/store names. Use only original Korean artwork from Apple Marketing Tools and Google Partner Marketing Hub, stored locally without graphical modifications. App Store's preferred black badge comes first. Apple artwork is displayed at 44px height; Google is 45px to keep its visible background at least as tall despite its tiny original transparent bottom edge. Reserve 12px outer clearance and 24px between badges on a solid backdrop. Wrap at narrow widths instead of reducing badge height or changing aspect ratio. Add the required trademark credits once in the footer. Source guidelines and exact asset provenance are documented in the landing README (verified 2026-12-05).

Goal: explain digital valet and route customers to `app.makkigo.com`, agents to `valet.makkigo.com` and existing merchant administrators to `tickets.makkigo.com`. Keep the interactive example ticket, chronological usage steps and FAQ. The example is explicitly labelled and never sends real requests. Do not publish invented metrics, pricing, contacts or store destinations.

Reference observations: Sweedr uses a fixed translucent white 72px header, viewport-height photographic/video scenes, large white copy aligned to one side with light and bold weights, restrained rectangular actions, and a dark footer. Apply that visual structure to Makkigo rather than copying Sweedr media, wording or popup. Use locally stored Unsplash parking photography (sources in the landing README), a dark directional scrim for legibility, generous section spacing, an open white service/demo area and a photographic partner section. No autoplay, forced scroll snapping or blocking promotional popup. Maintain normal page scrolling.

Tokens: brand blue #2170D6, ink #17191B, muted #60656B, pale surface #F5F6F7, white #FFFFFF and footer #17191B. Use Korean system sans-serif, with 300/700 weight contrast in the hero and compact tracking in large headings; desktop hero around 64px, mobile 31–48px according to available width. Header 80px desktop / 68px mobile; content maximum 1200px. Actions use 8px radius, the demo ticket 18px. Full-width photography is the main visual, with no rounded outer hero panel or repetitive feature-card grid. These choices preserve the reference's photographic character while keeping Makkigo's service content and blue actions.

Use semantic sections, one h1, visible focus, skip navigation, native FAQ details and polite demo announcements. Mobile navigation uses an accessible disclosure, closes on link selection or Escape, and returns focus on Escape. Hero and partner copy must remain readable over images on narrow screens. Respect reduced motion. Verify 320px, 390px, 768px and desktop widths without horizontal overflow, menu keyboard behavior, demo transitions, FAQ, lint, typecheck and production build. Deployment infrastructure remains outside this draft's scope.

## Vehicle entry and brand selection
Active, 2026-12-04. Evidence: user request, `VehicleManagement`, `AddVehicleSheet`, `usePlateInput`, and the user onboarding brand/model steps. Reuse the existing primary #2170D6, white #FFFFFF, base text #03090F, muted #717171, application typeface and button variants.

Selecting a listed brand advances directly to the model step. Custom brand typing stays in its input step until confirmed. Changing the brand clears the previous model; navigating back preserves the selected brand.

On the agent vehicle screen, place icon-only camera and microphone buttons on the left and the vehicle-add action on the right. Use two equal-width groups with an 8px gap: the left contains two equal buttons with an 8px internal gap; the right contains the add button. The left group, including its gap, is exactly as wide as the add button. Keep all three buttons 60px tall with the existing 18px corner radius; reduce horizontal padding and label size as needed at 320px. Preserve focus styles and accessible button names. The microphone indicates listening with its active variant and pressed state.

The camera opens the add sheet and starts native capture immediately. The microphone starts native speech input in a separate centered dialog, with a microphone indicator, live transcript, cancel and finish actions. While speech is active, keep the add sheet closed and avoid opening the keyboard. Finishing waits for the final native result; cancellation stops listening and returns home. Success opens the add sheet with the recognized number; failure or permission denial opens manual entry with the existing feedback and settings action. The add sheet contains no camera or microphone buttons. Merchant selection and explicit submission remain required. Share one input session across the shortcuts and dialogs; stop speech when closing and ignore late canceled results. Preserve manual entry. Unsupported app versions and browsers retain the full-width manual-add action. Reuse the existing dialog's focus trap, Escape/app-back handling, primary colors and 16px radius, and respect reduced motion for the microphone indicator. Validate exclusive modal visibility, recognition-to-form handoff, finishing, cancellation/closing, permission errors, timeout, and responsive geometry at 320px and wider phone widths.
