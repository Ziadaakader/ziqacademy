# Website Studio

1. Upload the project files to your existing repository, keeping the folder structure. Do not upload node_modules or .next.
2. After the deployment finishes, sign in at /admin and select Website Studio.
3. Select a layer or click an element in the canvas. Edit its text, colour, size, spacing, width, and entrance animation. Drag layers or use the arrow buttons to reorder them.
4. Add, duplicate, hide or remove elements. Switch between desktop and mobile previews. Undo and redo work during the current editing session.
5. Save draft to keep changes without publishing. Enable “Use visual layout on published home page” and publish when ready to replace the animated story with the block layout. Disable it to return to the original story.
6. The score controls set the home-page IBAS conversion and ATAR equivalent. The initial values are 44.75 and 99.8. Tutor directory scores still come from the tutors table.
7. The studio uses the existing site_content table and draft/publish service. If that table has not been created, use the existing supabase/site_content.sql setup file.

The studio is a block-based editor. It supports responsive widths and entrance animations. The original scroll-driven scenes remain code-driven and cannot be rebuilt or edited freely in the studio. The original text editor remains available at /admin/edit.

Use Node.js 22 or newer for local development. Run npm ci, then npm run dev.
