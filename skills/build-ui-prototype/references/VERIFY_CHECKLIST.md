# Manual verification checklist (no source access)

Open the real product screen next to the prototype and check:

- [ ] Header/chrome matches the surface the screen lives in (not the chrome of a different area of the product)
- [ ] Only the design-system stylesheet is loaded; no Tailwind or other toolkit
- [ ] Button, input and dropdown shapes match (pill vs. square, circular icon buttons). If not, the theme/token `:root` layer is missing
- [ ] Every icon renders (blank icons = cross-origin sprite or wrong symbol name)
- [ ] Spacing uses the design system's scale; no arbitrary px
- [ ] No hand-picked hex for surfaces, borders or status colors
- [ ] Primary vs. secondary buttons use the right variants, in the product's order (often primary rightmost in modals)
- [ ] Tables use the product's table classes, the same column set, and the same row-action pattern
- [ ] Every label, column header and button string is copied from production
- [ ] Font is inherited from the design system (no `font-family` declared by the mock)
- [ ] 0 console errors
