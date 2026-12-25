/**
 * DocsBar's and DocsSidebar's default content: IronPDF's documentation. One tree
 * for the phone bar and the desktop sidebar.
 *
 * The SECTIONS are the DS's own Docs list, the product drawer's Docs dropdown
 * (`productMenuContent.docs` in nav-content.ts: labels and icons read from it
 * here, so a section renamed there is renamed here) — Ball, 2026-12-24:
 * "ยึดตามของเรา", over the live site's own list (which has Overview, Product
 * Updates and Video Tutorials, and no Code Examples or Online Demo).
 *
 * The PAGES under a section are the live site's, read off the Docs menu of
 * ironpdf.com/get-started/windows/ at 390 on 2026-12-24 (290 pages), for the
 * sections the site has. Code Examples and Product Updates (under `foot`) were
 * read off the site's own sidebar on 2026-12-25; labels, groups and order are
 * Figma's too (3115:2096, 3115:2098). Online Demo and API Reference are links
 * of their own. Paths are ironpdf.com's; a consumer documenting another
 * product passes its own tree.
 *
 * GENERATED once from that read, then owned here: nothing re-reads the site.
 */
import { productMenuContent } from './nav-content';
import type { IconName } from './icons';

/** A page, or a heading over pages. A node with `children` has no page of its own. */
export interface DocsPage {
  label: string;
  href?: string;
  children?: DocsPage[];
  /** DocsSidebar draws this heading in caps, as a category (Tutorials' Use Cases). A node whose children have children is one without being told. */
  category?: boolean;
}

export interface DocsSection {
  label: string;
  icon: IconName;
  /** A section with no `pages` is a link. */
  href?: string;
  /** Opens elsewhere: draws the ↗ square, as the dropdown does (API Reference). */
  external?: boolean;
  pages?: DocsPage[];
  /** How DocsSidebar splits the section, when Figma draws it under more than one header (Get Started). DocsBar reads `pages`. */
  sidebar?: DocsSection[];
}

export interface DocsNav {
  sections: DocsSection[];
  /** The tinted row at the end (Product Changelog). A link in DocsBar; its `sidebar`, if any, is an area of DocsSidebar. */
  foot?: DocsSection;
}

const row = (label: string) => {
  const r = productMenuContent.docs.rows.find((x) => x.label === label);
  if (!r) throw new Error(`docs-nav: no Docs row named "${label}" in productMenuContent`);
  return { label: r.label, icon: r.icon as IconName, ...('external' in r && r.external ? { external: true } : {}) };
};

const getStarted: DocsPage[] = [
  { label: "Quickstart Guide", href: "/get-started/quickstart/" },
  { label: "Installation Overview", href: "/get-started/installation-overview/" },
  { label: "Native vs Remote Engine", href: "/get-started/ironpdfengine/" },
  { label: "Using License Keys", href: "/get-started/license-keys/" },
  { label: "Install the IronPDF Library", children: [
    { label: "Use on Windows", href: "/get-started/windows/" },
    { label: "Use on Mac", href: "/get-started/macos/" },
    { label: "Use on Linux", href: "/get-started/linux/" },
    { label: "Use on Android", href: "/get-started/android/" },
  ] },
  { label: "Deploy to Cloud / Container", children: [
    { label: "Deploying to Azure", href: "/get-started/azure/" },
    { label: "Deploying to AWS", href: "/get-started/aws/" },
    { label: "Run IronPDF in Docker", href: "/get-started/ironpdf-docker/" },
    { label: "Run IronPDF as a remote container", href: "/get-started/ironpdfengine-docker/" },
  ] },
  { label: "Platform-Specific Packages", children: [
    { label: "Windows Installer", href: "/get-started/ironpdf-installer/" },
    { label: "NuGet Packages", href: "/get-started/advanced-installation-nuget/" },
  ] },
  { label: "Other .NET Language Support", children: [
    { label: "Coding with VB.NET", href: "/get-started/vb-net-pdf/" },
    { label: "Coding with F#", href: "/get-started/fsharp-pdf-library-html-to-pdf/" },
  ] },
];

export const docsNav: DocsNav = {
  sections: [
    {
      ...row("Get Started"),
      pages: getStarted,
      /* Figma 3115:2092: the landing page and the Quickstart, then everything
         about installing under a header of its own. */
      sidebar: [
        { ...row("Get Started"), pages: [{ label: "Overview", href: "/docs/" }, getStarted[0]] },
        { label: "Installation", icon: "gearSolid", pages: getStarted.slice(1) },
      ],
    },
    { ...row("AI Agents"), pages: [
      { label: "AI-Integrated Workflow", href: "/ai-agents/ai/" },
      { label: "Claude Code", href: "/ai-agents/claude-code/" },
      { label: "ChatGPT Codex", href: "/ai-agents/chatgpt-codex/" },
      { label: "GitHub Copilot", href: "/ai-agents/github-copilot/" },
      { label: "Cursor", href: "/ai-agents/cursor/" },
      { label: "Google Antigravity", href: "/ai-agents/antigravity/" },
    ] },
    { ...row("Tutorials"), pages: [
      { label: "Use Cases", category: true, children: [
        { label: "HTML to PDF", href: "/tutorials/html-to-pdf/" },
        { label: "Digital Signatures", href: "/how-to/signing/" },
        { label: "PDF Encryption", href: "/tutorials/encrypt-pdf-csharp/" },
        { label: "PDF Redaction", href: "/tutorials/pdf-redaction-csharp/" },
        { label: "Batch PDF Processing", href: "/tutorials/batch-pdf-processing-csharp/" },
        { label: "AI PDF Processing", href: "/tutorials/ai-powered-pdf-processing-csharp/" },
        { label: "PDF Forms", href: "/tutorials/pdf-forms-csharp-article/" },
        { label: "PDF Reports", href: "/tutorials/crystal-reports-alternative-csharp/" },
        { label: "Invoice Processing", href: "/tutorials/csharp-invoice-processing/" },
        { label: "PDF/A Archiving", href: "/tutorials/pdfa-archiving-csharp/" },
        { label: "PDF Accessibility (PDF/UA)", href: "/tutorials/pdf-accessibility-csharp-pdfua-tutorial/" },
        { label: "Section 508 Compliance", href: "/tutorials/government-accessible-pdf/" },
      ] },
      { label: "Feature Guides", category: true, children: [
        { label: "Creating PDFs", href: "/tutorials/csharp-create-pdf-complete-tutorial/" },
        { label: "Converting PDFs", href: "/tutorials/convert-pdf/" },
        { label: "Editing PDFs", href: "/tutorials/csharp-edit-pdf-complete-tutorial/" },
        { label: "Organize PDFs", href: "/tutorials/organize-pdfs-complete-tutorial/" },
        { label: "Sign and Secure PDFs", href: "/tutorials/csharp-pdf-security-complete-tutorial/" },
        { label: "Additional Features", href: "/tutorials/pdf-assets-and-performance-csharp/" },
      ] },
    ] },
    { ...row("How-Tos"), pages: [
      { label: "Create PDFs", children: [
        { label: "Design Perfect PDFs", children: [
          { label: "Create New PDFs", href: "/how-to/create-new-pdfs/" },
          { label: "Add Headers & Footers", href: "/how-to/headers-and-footers/" },
          { label: "Add Page Numbers", href: "/how-to/page-numbers/" },
          { label: "Embed Images with DataURIs", href: "/how-to/datauris/" },
          { label: "Embed Images from Azure Blob Storage", href: "/how-to/images-azure-blob-storage/" },
          { label: "OpenAI for PDF", href: "/how-to/openai/" },
        ] },
        { label: "Full PDF Customization", children: [
          { label: "Orientation & Rotation", href: "/how-to/page-orientation-rotation/" },
          { label: "Custom Paper Size", href: "/how-to/custom-paper-size/" },
        ] },
        { label: "Standards Compliance", children: [
          { label: "Export PDF/A Format Docs in C#", href: "/how-to/pdfa/" },
          { label: "Export PDF/UA Format Docs in C#", href: "/how-to/pdfua/" },
          { label: "Export Different PDF Versions", href: "/how-to/pdf-versions/" },
        ] },
      ] },
      { label: "Convert PDFs", children: [
        { label: "Versatile PDF Conversion", children: [
          { label: "PDF from HTML String", href: "/how-to/html-string-to-pdf/" },
          { label: "PDF from HTML File", href: "/how-to/html-file-to-pdf/" },
          { label: "PDF from HTML Element", href: "/how-to/html-element-to-pdf/" },
          { label: "PDF from HTML ZIP File", href: "/how-to/html-zip-file-to-pdf/" },
          { label: "PDF from URL", href: "/how-to/url-to-pdf/" },
          { label: "Image to PDF", href: "/how-to/image-to-pdf/" },
          { label: "Image from PDF", href: "/how-to/rasterize-pdf-to-images/" },
          { label: "Convert DOCX to PDF", href: "/how-to/docx-to-pdf/" },
          { label: "Word Mail Merge to PDF", href: "/how-to/word-mail-merge-to-pdf/" },
          { label: "Convert RTF to PDF", href: "/how-to/rtf-to-pdf/" },
          { label: "Convert MD to PDF", href: "/how-to/md-to-pdf/" },
          { label: "Convert XML to PDF", href: "/how-to/xml-to-pdf/" },
          { label: "PDF to HTML", href: "/how-to/pdf-to-html/" },
          { label: "PDF to SVG", href: "/how-to/pdf-to-svg/" },
        ] },
        { label: "Dynamic Web Page to PDFs", children: [
          { label: "PDF from ASPX Pages", href: "/how-to/aspx-to-pdf/" },
          { label: "XAML to PDF (MAUI)", href: "/how-to/xaml-to-pdf-maui/" },
          { label: "Generate PDF Reports", href: "/how-to/csharp-pdf-reports/" },
          { label: "Create PDFs in Blazor Servers", href: "/how-to/blazor-tutorial/" },
          { label: "Razor to PDF (Blazor Server)", href: "/how-to/razor-to-pdf-blazor-server/" },
          { label: "CSHTML to PDF (Razor Pages)", href: "/how-to/cshtml-to-pdf-razor/" },
          { label: "CSHTML to PDF (MVC Core)", href: "/how-to/cshtml-to-pdf-mvc-core/" },
          { label: "CSHTML to PDF (MVC Framework)", href: "/how-to/cshtml-to-pdf-mvc-framework/" },
          { label: "CSHTML to PDF (Headlessly)", href: "/how-to/cshtml-to-pdf-razor-headlessly/" },
        ] },
        { label: "Web Accessibility", children: [
          { label: "TLS Website & System Logins", href: "/how-to/logins/" },
          { label: "Cookies", href: "/how-to/cookies/" },
          { label: "HTTP Request Header", href: "/how-to/http-request-header/" },
          { label: "Proxy Configuration", href: "/how-to/proxy/" },
          { label: "Linearize PDFs", href: "/how-to/linearize-pdf/" },
        ] },
        { label: "Tailored PDF Conversion", children: [
          { label: "Rendering Options", href: "/how-to/rendering-options/" },
          { label: "Set Custom Margins", href: "/how-to/custom-margins/" },
          { label: "Grayscale", href: "/how-to/color-grayscale/" },
        ] },
        { label: "Refine PDF Layout", children: [
          { label: "Add a Table of Contents", href: "/how-to/table-of-contents/" },
          { label: "Page Breaks", href: "/how-to/html-to-pdf-page-breaks/" },
          { label: "Fit to Paper & Zoom", href: "/how-to/viewport-zoom/" },
        ] },
      ] },
      { label: "Edit PDFs", children: [
        { label: "Edit PDF Objects", children: [
          { label: "PDF DOM Object", href: "/how-to/access-pdf-dom-object/" },
          { label: "Save & Export PDF Documents", href: "/how-to/export-save-pdf-csharp/" },
          { label: "Load PDFs from Memory", href: "/how-to/pdf-memory-stream/" },
          { label: "Export PDFs to Memory", href: "/how-to/pdf-to-memory-stream/" },
        ] },
        { label: "Edit Document Text", children: [
          { label: "Parse PDFs in C#", href: "/how-to/csharp-parse-pdf/" },
          { label: "Extract Text & Images", href: "/how-to/extract-text-and-images/" },
          { label: "Redact Text & Regions", href: "/how-to/redact-text/" },
          { label: "Replace Text in PDF", href: "/how-to/find-replace-text/" },
        ] },
        { label: "Enhance PDF Design", children: [
          { label: "Add & Edit Annotations", href: "/how-to/annotations/" },
          { label: "Stamp Text & Images", href: "/how-to/stamp-text-image/" },
          { label: "Custom Watermarks", href: "/how-to/custom-watermark/" },
          { label: "Backgrounds & Foregrounds", href: "/how-to/background-foreground/" },
          { label: "Draw Text & Bitmap", href: "/how-to/draw-text-and-bitmap/" },
          { label: "Draw Line & Rectangle", href: "/how-to/draw-line-and-rectangle/" },
          { label: "Rotate Text and Pages", href: "/how-to/rotating-text/" },
          { label: "Transform PDF Pages", href: "/how-to/transform-pdf-pages/" },
        ] },
      ] },
      { label: "Organize PDFs", children: [
        { label: "Edit PDF Structure", children: [
          { label: "Add, Copy & Delete PDF Pages", href: "/how-to/add-copy-delete-pages-pdf/" },
          { label: "Merge or Split PDFs", href: "/how-to/merge-or-split-pdfs/" },
          { label: "Split Multipage PDF", href: "/how-to/split-multipage-pdf/" },
        ] },
        { label: "Supplementary Organization", children: [
          { label: "Add & Remove Attachments", href: "/how-to/add-remove-attachments/" },
          { label: "Outlines & Bookmarks", href: "/how-to/bookmarks/" },
        ] },
      ] },
      { label: "Sign and Secure PDFs", children: [
        { label: "Ensure Authenticity", children: [
          { label: "Signing PDFs", href: "/how-to/signing/" },
          { label: "Signing PDFs with HSM", href: "/how-to/signing-pdf-with-hsm/" },
          { label: "Signing PDFs with Azure Key Vault", href: "/how-to/signing-pdf-with-azure-key-vault/" },
          { label: "Verify PDF Signatures", href: "/how-to/verify-pdf-signatures/" },
          { label: "Set & Edit Metadata", href: "/how-to/metadata/" },
          { label: "Edit & Sign Revision History", href: "/how-to/revision-history/" },
        ] },
        { label: "PDF Form Management", children: [
          { label: "Create PDF Forms", href: "/how-to/create-forms/" },
          { label: "Fill & Edit PDF Forms", href: "/how-to/edit-forms/" },
        ] },
        { label: "Document Safety", children: [
          { label: "Sanitize PDF", href: "/how-to/sanitize-pdf/" },
          { label: "Set PDF Passwords and Permissions", href: "/how-to/pdf-permissions-passwords/" },
        ] },
      ] },
      { label: "Others", children: [
        { label: "Support Web Assets", children: [
          { label: "Debug HTML with Chrome", href: "/how-to/pixel-perfect-html-to-pdf/" },
          { label: "CSS (Screen & Print)", href: "/how-to/html-to-pdf-responsive-css/" },
          { label: "Images (jpg, png, svg, gif, etc)", href: "/how-to/add-images-to-pdfs/" },
          { label: "JavaScript (Custom Render Delays)", href: "/how-to/javascript-to-pdf/" },
          { label: "Use WaitFor to Delay PDF Render", href: "/how-to/waitfor/" },
          { label: "Fonts (Web & Icon)", href: "/how-to/webfonts-webicons/" },
          { label: "Use SVG Graphics", href: "/how-to/SVGs/" },
          { label: "Manage Fonts", href: "/how-to/manage-fonts/" },
          { label: "Custom Hyphenation", href: "/how-to/custom-hyphenation/" },
          { label: "Support UTF-8 and International Languages", href: "/how-to/utf-8/" },
          { label: "Base URLs & Asset Encoding", href: "/how-to/base-urls/" },
          { label: "Render WebGL Sites", href: "/how-to/render-webgl/" },
          { label: "Chrome PDF Rendering Engine", href: "/how-to/ironpdf-2021-chrome-rendering-engine-eap/" },
        ] },
        { label: "Performance and Compression", children: [
          { label: "PDF Compression", href: "/how-to/pdf-compression/" },
          { label: "Async & Multithreading", href: "/how-to/async/" },
          { label: "Custom Logging", href: "/how-to/custom-logging/" },
          { label: "Flatten PDFs", href: "/how-to/pdf-image-flatten-csharp/" },
        ] },
        { label: "PDF Viewing and Printing", children: [
          { label: "Viewing PDFs in MAUI", href: "/how-to/pdf-viewing/" },
          { label: "Print to a Physical Printer", href: "/how-to/print-pdf/" },
        ] },
      ] },
    ] },
    { ...row("Code Examples"), pages: [
      { label: "Create PDFs", children: [
        { label: "Design Perfect PDFs", children: [
          { label: "Create Blank Page", href: "/examples/create-blank-page/" },
          { label: "Add Classic Text Headers & Footers", href: "/examples/headers-and-footers/" },
          { label: "Add HTML Headers & Footers", href: "/examples/html-headers-and-footers/" },
          { label: "Embedding Bitmaps and Images", href: "/examples/embed-image-base64/" },
        ] },
        { label: "Full PDF Customization", children: [
          { label: "Custom PDF Size", href: "/examples/custom-pdf-paper-size/" },
          { label: "Portrait & Landscape Orientation", href: "/examples/pdf-page-orientation/" },
        ] },
        { label: "Standards Compliance", children: [
          { label: "PDF/UA", href: "/examples/pdfua/" },
          { label: "PDF/A", href: "/examples/pdfa/" },
        ] },
        { label: "PDF Viewing and Printing", children: [
          { label: "Paper Printing PDFs", href: "/examples/paper-printing-pdfs/" },
        ] },
      ] },
      { label: "Convert PDFs", children: [
        { label: "Versatile PDF Conversion", children: [
          { label: "HTML Files to PDF", href: "/examples/file-to-pdf/" },
          { label: "HTML String to PDF", href: "/examples/using-html-to-create-a-pdf/" },
          { label: "URL to a PDF", href: "/examples/converting-a-url-to-a-pdf/" },
          { label: "Images To PDF", href: "/examples/image-to-pdf/" },
          { label: "C# PDF to Image Code Example (Without Losing Quality)", href: "/examples/rasterize-a-pdf-to-images/" },
          { label: "DOCX to PDF", href: "/examples/docx-to-pdf/" },
          { label: "RTF to PDF", href: "/examples/convert-rtf-to-pdf/" },
          { label: "Markdown to PDF", href: "/examples/markdown-to-pdf/" },
          { label: "TIFF to PDF with Multi-Page Support", href: "/examples/multi-frame-tiff-to-pdf/" },
          { label: "PDF to HTML", href: "/examples/pdf-to-html/" },
        ] },
        { label: "Dynamic Web Page to PDFs", children: [
          { label: "XAML to PDF (MAUI)", href: "/examples/xaml-to-pdf-maui/" },
          { label: "Razor to PDF (Blazor Server)", href: "/examples/razor-to-pdf-blazor-server/" },
          { label: "CSHTML to PDF (Razor Pages)", href: "/examples/cshtml-to-pdf-razor/" },
          { label: "CSHTML to PDF (MVC Core)", href: "/examples/cshtml-to-pdf-mvc-core/" },
          { label: "CSHTML to PDF (MVC Framework)", href: "/examples/cshtml-to-pdf-mvc-framework/" },
          { label: "ASPX Page to PDF", href: "/examples/rendering-aspx-pages-as-pdfs/" },
          { label: "ASPX Page to PDF Settings", href: "/examples/aspx-to-pdf-settings/" },
          { label: "Angular.JS to PDF", href: "/examples/angular-to-pdf/" },
        ] },
        { label: "Web Accessibility", children: [
          { label: "TLS Website & System Logins", href: "/examples/ironpdf-website-and-system-logins/" },
          { label: "Cookies", href: "/examples/cookies/" },
          { label: "HTTP Request Header", href: "/examples/http-request-header/" },
        ] },
        { label: "Tailored PDF Conversion", children: [
          { label: "Set Custom Margins", href: "/examples/ironpdf-set-custom-margins/" },
          { label: "Add Headers/Footers on Specific Pages", href: "/examples/adding-headers-and-footers-advanced/" },
          { label: "Page Numbers and Page Breaks", href: "/examples/page-numbers-and-page-breaks/" },
          { label: "Attach a Cover Page", href: "/examples/pdf-cover-page/" },
          { label: "Set to Grayscale", href: "/examples/csharp-convert-pdf-to-grayscale/" },
        ] },
      ] },
      { label: "Edit PDFs", children: [
        { label: "Edit PDF Object", children: [
          { label: "Translate PDF Objects", href: "/examples/translate-pdf-objects/" },
          { label: "Scale PDF Objects", href: "/examples/scale-pdf-objects/" },
          { label: "Remove PDF Objects", href: "/examples/remove-pdf-objects/" },
        ] },
        { label: "Edit Document Text", children: [
          { label: "Read PDF Files in C#", href: "/examples/reading-pdf-text/" },
          { label: "Text Find and Replace", href: "/examples/csharp-replace-text-in-pdf/" },
          { label: "Editing PDFs", href: "/examples/editing-pdfs/" },
        ] },
        { label: "Enhance PDF Design", children: [
          { label: "Applying HTML, Text, Image and Barcode Stamps", href: "/examples/stamping-html-pdf-multiple/" },
          { label: "Stamping New Content", href: "/examples/stamping-new-content/" },
          { label: "Watermarking", href: "/examples/pdf-watermarking/" },
          { label: "Backgrounds & Foregrounds", href: "/examples/backgrounds-and-foregrounds/" },
          { label: "Annotations", href: "/examples/annotations/" },
        ] },
      ] },
      { label: "Organize PDFs", children: [
        { label: "Edit PDF Structure", children: [
          { label: "Merge Two or More PDFs", href: "/examples/merge-pdfs/" },
          { label: "Split a PDF and Extract Pages", href: "/examples/split-pdf-pages-csharp/" },
          { label: "Copying Pages between PDF Files", href: "/examples/copy-pdf-page-to-another-pdf-file/" },
          { label: "Remove Specific PDF Pages", href: "/examples/csharp-remove-page-from-pdf/" },
        ] },
        { label: "Supplementary Organization", children: [
          { label: "Add Attachments", href: "/examples/csharp-add-attachment-to-pdf/" },
          { label: "Outlines & Bookmarks", href: "/examples/bookmarks/" },
        ] },
      ] },
      { label: "Sign and Secure PDFs", children: [
        { label: "Ensure Authenticity", children: [
          { label: "Digital Signatures", href: "/examples/digitally-sign-a-pdf/" },
          { label: "Certificate Store Signing", href: "/examples/sign-pdf-windows-certificate-store/" },
          { label: "Deferred Signing", href: "/examples/deferred-pdf-signing/" },
        ] },
        { label: "PDF Form Management", children: [
          { label: "PDF Forms", href: "/examples/form-data/" },
        ] },
        { label: "Document Safety", children: [
          { label: "Passwords, Security & Metadata", href: "/examples/security-and-metadata/" },
          { label: "PDF Encryption & Decryption", href: "/examples/encryption-and-decryption/" },
          { label: "PDF Compression", href: "/examples/pdf-compression/" },
        ] },
      ] },
      { label: "Others", children: [
        { label: "Support Web Assets", children: [
          { label: "Responsive HTML to PDF", href: "/examples/viewport/" },
          { label: "HTML Rendering Settings", href: "/examples/pdf-generation-settings/" },
          { label: "JavaScript in HTML To PDF", href: "/examples/javascript-html-to-pdf/" },
          { label: "Execute Custom JavaScript", href: "/examples/execute-custom-javascript/" },
          { label: "JavaScript Message Listener", href: "/examples/javascript-message-listener/" },
          { label: "Rendering Charts in PDFs", href: "/examples/js-charts-to-pdf/" },
          { label: "Custom Fonts in HTML to PDF", href: "/examples/google-fonts-htmltopdf/" },
          { label: "Unicode & UTF-8 Support", href: "/examples/unicode/" },
          { label: "Add Barcodes in HTML to PDF", href: "/examples/barcode-htmltopdf/" },
        ] },
        { label: "Performance and Compression", children: [
          { label: "Async PDF Generation", href: "/examples/async/" },
          { label: "Multi Threaded Generation", href: "/examples/threading/" },
          { label: "Parallel PDF Generation", href: "/examples/parallel/" },
          { label: "Set Temp PDF File Path", href: "/examples/set-temp-path/" },
        ] },
      ] },
    ] },
    { ...row("Online Demo") },
    { ...row("Troubleshooting"), pages: [
      { label: "Contacting Technical Support", children: [
        { label: "How to Make an Engineering Support Request for IronPDF", href: "/troubleshooting/engineering-request-pdf/" },
        { label: "Getting the Best Support for IronPDF", href: "/troubleshooting/engineering-support-for-ironpdf/" },
        { label: "Quick IronPDF Troubleshooting", href: "/troubleshooting/quick-ironpdf-troubleshooting/" },
      ] },
      { label: "Licensing & Activation", children: [
        { label: "Apply a license key in IronPDF", href: "/troubleshooting/apply-a-license-key-in-ironpdf/" },
        { label: "Setting License Key in Web.config", href: "/troubleshooting/license-key-web.config/" },
        { label: "Unable to Connect to Licensing Server", href: "/troubleshooting/unable-to-connect-to-licensing-server/" },
        { label: "Linux/WSL Win32Exception License Error", href: "/troubleshooting/linux-wsl-win32exception-license/" },
        { label: "ASP.NET Web Forms License Validation", href: "/troubleshooting/aspnet-webforms-license-validation/" },
      ] },
      { label: "Installation & Packages", children: [
        { label: "Visual C++ Redistributable for Visual Studio", href: "/troubleshooting/visual-c-redistributable-for-visual-studio-ironpdf/" },
        { label: "IronCefSubprocess", href: "/troubleshooting/ironcefsubprocess/" },
        { label: "IronPDF Runtimes Folder", href: "/troubleshooting/ironpdf-runtimes-folder/" },
        { label: "Reduce Runtimes Folder Size", href: "/troubleshooting/reduce-runtimes-folder-size/" },
        { label: "Adding IronPDF to a software program installer", href: "/troubleshooting/adding-ironpdf-to-a-software-program-installer/" },
        { label: "What version of IronPDF should I use?", href: "/troubleshooting/what-version-of-ironpdf-should-i-use/" },
        { label: "IronPDF Package Size", href: "/troubleshooting/package-size-ironpdf/" },
        { label: "IronPdf.Slim", href: "/troubleshooting/ironpdf-slim/" },
        { label: "IronPdf.Linux", href: "/troubleshooting/ironpdf-linux/" },
        { label: "IronPdf.Native.UpdatedChrome", href: "/troubleshooting/ironpdf-native-updated-chrome/" },
        { label: "Assembly Mismatch After Version Upgrade", href: "/troubleshooting/assembly-mismatch-in-version-upgrade-for-net-framework-projects/" },
        { label: "Mixing Iron Product Versions", href: "/troubleshooting/mixing-major-versions-iron-suite/" },
        { label: "IronPdf.Slim v2025.5.6 Deployment Exception", href: "/troubleshooting/ironpdf-slim-v2025-5-6-deployment-exception/" },
        { label: "ClickOnce Version Incompatibility", href: "/troubleshooting/clickonce-troubleshooting/" },
        { label: ".NET Framework Crashes with Prefer32Bit", href: "/troubleshooting/rendering-crashes-dotnet-framework/" },
        { label: "IronPdfAssemblyVersionMismatchException", href: "/troubleshooting/ironpdf-assembly-version-mismatch-exception/" },
        { label: "Failed to deploy NuGet package", href: "/troubleshooting/failed-to-deploy-nuget-package/" },
        { label: "Error while deploying Chrome dependencies", href: "/troubleshooting/error-while-deploying-chrome-dependencies/" },
        { label: "Error while deploying Pdfium dependencies", href: "/troubleshooting/error-while-deploying-pdfium-dependencies/" },
        { label: "Invalid CefExecuteProcess return code of 0", href: "/troubleshooting/invalid-cefexecuteprocess-return-code-of-0/" },
        { label: "No function was found with the name SetLogEvent with error code (127)", href: "/troubleshooting/no-function-was-found-setlogevent-127/" },
        { label: "Access to the path 'Global-IronSoftwareDeploymentGlobal' is denied", href: "/troubleshooting/access-to-the-path-global-ironsoftwaredeploymentglobal-is-denied/" },
      ] },
      { label: "Cloud Deployment", children: [
        { label: "AWS Lambda / Amazon Linux 2", href: "/troubleshooting/aws-lambda-amazon-linux-2/" },
        { label: "Segmentation Fault on AWS Lambda", href: "/troubleshooting/segmentation-fault-aws-lambda/" },
        { label: "AWS Lambda Docker libnss3 Error", href: "/troubleshooting/aws-lambda-docker-libnss3/" },
        { label: "AWS Lambda .NET 8 Chromium Binary", href: "/troubleshooting/aws-lambda-dotnet8-chromium-binary/" },
        { label: "Missing Dependencies in Lambda Deployment", href: "/troubleshooting/missing-dependencies-lambda-deployment/" },
        { label: "CustomDeploymentDirectory in Lambda", href: "/troubleshooting/customdeploymentdirectory-aws-lambda/" },
        { label: "AWS Lambda Without Docker", href: "/troubleshooting/aws-lambda-without-docker/" },
        { label: "AWS Log Files", href: "/troubleshooting/aws-log-files/" },
        { label: "Debugging Azure Functions Project on Local Machine", href: "/troubleshooting/debugging-azure-functions-on-local-machine-ironpdf/" },
        { label: "Azure App Service Linux - Chrome Renderer Fails on Cold Start", href: "/troubleshooting/azure-app-service-linux-cold-start/" },
        { label: "Fixing gRPC Connection Errors in Azure Containers", href: "/troubleshooting/azure-grpc-connection-errors/" },
        { label: "Resolve Azure Pipeline Errors While Deploying Azure Function", href: "/troubleshooting/azure-pipeline-function-deployment-errors/" },
        { label: "Azure Linux Run From Package", href: "/troubleshooting/azure-linux-website-run-from-package/" },
        { label: "Missing Native Dependencies on Azure Linux", href: "/troubleshooting/azure-linux-app-service-deployment/" },
        { label: "Azure App Service (Debian 10 Buster) - Missing Package Dependencies", href: "/troubleshooting/azure-app-service-debian-10-packages/" },
        { label: "Startup Crash with Run From Package", href: "/troubleshooting/azure-website-run-from-package-startup-crash/" },
        { label: "Azure Plans and Tiers", href: "/troubleshooting/azure/" },
        { label: "Azure Log Files", href: "/troubleshooting/azure-log-files/" },
        { label: "Azure Blob Storage", href: "/troubleshooting/blob-storage/" },
        { label: "Google Cloud Run Deployment", href: "/troubleshooting/google-cloud-run-deployment/" },
        { label: "502 Bad Gateway", href: "/troubleshooting/502-bad-gateway/" },
        { label: "Startup Failure with Run From Package", href: "/troubleshooting/ironpdf-on-azure-app-service-startup-failure-with-website-run-from-package/" },
        { label: "502 Run From Package Loop", href: "/troubleshooting/ironpdf-on-azure-app-service-windows-multi-process-mode-fails-with-website-run-from-package/" },
      ] },
      { label: "Docker, Linux & Platforms", children: [
        { label: "Red Hat Enterprise Linux (RHEL) support", href: "/troubleshooting/red-hat-enterprise-linux-support/" },
        { label: "Deployment Troubleshooting for IronPdf on Debian 10 (Buster)", href: "/troubleshooting/debian-10-deployment/" },
        { label: "libjpeg8 Missing on Debian 12", href: "/troubleshooting/debian-12-libjpeg8-missing/" },
        { label: "IronPDF Azure/Linux Ubuntu 24.04 Dependency Issue (.NET 9/.NET 10)", href: "/troubleshooting/ubuntu-2404-dotnet9-dependency/" },
        { label: "Docker Build Fails Due to xorg-x11-utils on Amazon Linux 2023", href: "/troubleshooting/amazon-linux-2023-xorg-conflict/" },
        { label: "Linux ARM64 in Docker", href: "/troubleshooting/linux-arm64-docker/" },
        { label: "Vulkan/ANGLE Initialization in Docker", href: "/troubleshooting/vulkan-angle-initialization-docker/" },
        { label: "Native Library Error on macOS ARM", href: "/troubleshooting/ironpdfengine-docker-connection-fails-on-macos-arm/" },
        { label: "IronPdfEngine Docker Output", href: "/troubleshooting/ironpdfengine-docker-output-not-as-expected/" },
        { label: "Windows Nano Server / Servercore in .Net6 do not support System.Drawing", href: "/troubleshooting/libcef-dll-203/" },
        { label: "Missing Fonts on Server Core", href: "/troubleshooting/windows-server-core-container-fonts/" },
        { label: "Windows Server Support", href: "/troubleshooting/windows-server-support/" },
        { label: ".NET Framework Windows Service Exceptions", href: "/troubleshooting/dotnet-framework-windows-service-exceptions/" },
        { label: "System.Drawing.Common Alternatives (.NET 7 & Non-Windows)", href: "/troubleshooting/system-drawing-common-ironpdf/" },
        { label: "IronPdf and IIS", href: "/troubleshooting/ironpdf-and-iis/" },
        { label: "Blazor Server / WebAssembly (WASM)", href: "/troubleshooting/blazor-server-webassembly-wasm/" },
        { label: "Kerberos", href: "/troubleshooting/kerberos/" },
        { label: "Registry is not supported on this platform", href: "/troubleshooting/registry-is-not-supported-on-this-platform/" },
        { label: "GPU process isn't usable", href: "/troubleshooting/gpu-process-isnt-usable/" },
        { label: "Debugger Hang on Linux", href: "/troubleshooting/linux-debugger-crash-hang-blank-pdf/" },
        { label: "Virtual Path Save Errors", href: "/troubleshooting/file-save-virtual-paths/" },
        { label: "IronPdfEngine Version Mismatch", href: "/troubleshooting/ironpdfengine-version-mismatch/" },
        { label: "UpdatedChrome glibc on Linux", href: "/troubleshooting/updatedchrome-linux-glibc/" },
        { label: "Cleaner Fails on ARM64", href: "/troubleshooting/cleaner-scanning-arm64/" },
        { label: "NetworkIdle2 Memory Leak", href: "/troubleshooting/networkidle2-memory-leak-linux/" },
      ] },
      { label: "Rendering & Layout", children: [
        { label: "Bootstrap / Flex / CSS", href: "/troubleshooting/bootstrap-flex-css/" },
        { label: "Pixel Perfect HTML Formatting", href: "/troubleshooting/pixel-perfect-html-formatting/" },
        { label: "CSS Page Breaks", href: "/troubleshooting/css-page-breaks/" },
        { label: "`@page` Overrides RenderingOptions", href: "/troubleshooting/override-css-page-rules-renderingoptions/" },
        { label: "Initializing RenderingOptions Correctly", href: "/troubleshooting/rendering-options-initialization/" },
        { label: "Headers/Footers and Page Breaks", href: "/troubleshooting/headers-footers-page-breaks/" },
        { label: "MaxHeight in Headers and Footers", href: "/troubleshooting/maxheight-header-footer/" },
        { label: "Chunked Headers and Footers", href: "/troubleshooting/headers-footers-large-pdf-chunks/" },
        { label: "Header and Content Misalignment", href: "/troubleshooting/header-content-misalignment/" },
        { label: "Default Placeholders", href: "/troubleshooting/default-placeholders/" },
        { label: "Table Headers", href: "/troubleshooting/table-headers/" },
        { label: "Rectangle Positioning", href: "/troubleshooting/rectangle-construction-positioning/" },
        { label: "Resize, Extend, Transform", href: "/troubleshooting/page-resize-extend-transform/" },
        { label: "PDF Differs from Chrome Print Preview", href: "/troubleshooting/unidentical-pdf-chrome-print-preview/" },
        { label: "UpdatedChrome Rendering Fixes", href: "/troubleshooting/updated-chrome-rendering/" },
        { label: "PDF/UA Renders Gray Background", href: "/troubleshooting/pdfua-rendering-gray/" },
        { label: "IronPDF - _blank hyperlinks in a PDF open in same browser tab", href: "/troubleshooting/ironpdf-blank-hyperlinks-open-in-same-browser-tab/" },
        { label: "Print From Network Printer", href: "/troubleshooting/print-from-network-printer/" },
        { label: "Unhandled case for AdaptiveRenderEngine", href: "/troubleshooting/unhandled-case-for-adaptiverenderengine/" },
        { label: "AccessViolationException After InsertPdf with HTML Headers/Footers", href: "/troubleshooting/access-violation-insertpdf-html-headers-footers/" },
        { label: "Chromium 146 Upgrade", href: "/troubleshooting/updated-chrome-chromium-146/" },
      ] },
      { label: "Fonts & Text", children: [
        { label: "Fonts", href: "/troubleshooting/fonts/" },
        { label: "Font Kerning", href: "/troubleshooting/font-kerning/" },
        { label: "Add Fonts Using CSS", href: "/troubleshooting/adding-fonts-with-css/" },
        { label: "Custom Font Embedding on Linux", href: "/troubleshooting/linux-custom-font-embedding/" },
        { label: "Font Differences on Linux", href: "/troubleshooting/font-discrepancies-windows-linux/" },
        { label: "Broken Font on AWS Lambda", href: "/troubleshooting/broken-font-aws-lambda/" },
        { label: "Adobe Fonts as Type 3", href: "/troubleshooting/adobe-fonts-type3-truetype/" },
        { label: "Emojis Not Rendering", href: "/troubleshooting/emojis-not-rendering/" },
        { label: "International Languages and CMJK", href: "/troubleshooting/international-languages-and-cmjk/" },
        { label: "Out-of-Order Text Extraction", href: "/troubleshooting/out-of-order-text-extraction/" },
      ] },
      { label: "Export, Images & Streams", children: [
        { label: "Convert PDF to Base64", href: "/troubleshooting/convert-pdf-to-base64/" },
        { label: "Rasterize to Image using MemoryStream", href: "/troubleshooting/rasterize-to-image-using-memorystream/" },
        { label: "Transparency and Color in PDF-to-Image", href: "/troubleshooting/transparency-color-rendering/" },
        { label: "Large Output Files Using ImageToPDF", href: "/troubleshooting/imagetopdf-file-size/" },
        { label: "Render view to string", href: "/troubleshooting/render-view-to-string/" },
        { label: "Bitonal Compression Unexpected Results", href: "/troubleshooting/bitonal-compression-unexpected-results/" },
        { label: "Images Could Not Be Redacted Warning", href: "/troubleshooting/images-could-not-be-redacted/" },
      ] },
      { label: "Forms, Bookmarks & Metadata", children: [
        { label: "Form Field Font Fallback", href: "/troubleshooting/custom-fonts-form-fields/" },
        { label: "AccessViolationException in Forms", href: "/troubleshooting/access-violation-form-processing/" },
        { label: "Garbled Pages.Lines Bookmarks", href: "/troubleshooting/add-bookmarks-with-extracttextfrompage/" },
        { label: "MetaData Visibility", href: "/troubleshooting/metadata-visibility/" },
        { label: "Author Names in PDF Metadata", href: "/troubleshooting/author-entity-pdf-metadata/" },
      ] },
      { label: "Performance & Memory", children: [
        { label: "Initial render is slow", href: "/troubleshooting/initial-render-slow/" },
        { label: "IronPDF Performance Assistance", href: "/troubleshooting/ironpdf-performance-assistance/" },
        { label: "Render Delay & Timeout", href: "/troubleshooting/render-delay-timeout/" },
        { label: "Timeout while rendering PDF", href: "/troubleshooting/timeout-while-rendering-pdf/" },
        { label: "HTML Rendering Overhead", href: "/troubleshooting/html-rendering-overhead/" },
        { label: "UpdatedChrome for Faster Rendering", href: "/troubleshooting/updatedchrome-rendering-performance/" },
        { label: "Memory Leak in IronPDF", href: "/troubleshooting/memory-leak-in-ironpdf/" },
        { label: "CEF/Chromium Memory Usage", href: "/troubleshooting/cef-chromium-memory-usage/" },
        { label: "Monitor Memory in Linux/WSL", href: "/troubleshooting/monitor-memory-usage-linux-wsl/" },
        { label: "IronPDF LinxARM Cannot Allocate Memory", href: "/troubleshooting/linux-arm-cannot-allocate-memory/" },
        { label: "Error while opening document from bytes: 'bad allocation'", href: "/troubleshooting/error-while-opening-document-from-bytes-bad-allocation/" },
        { label: "Orphaned CEF Subprocess on macOS ARM", href: "/troubleshooting/orphaned-cef-processes-macos-arm/" },
        { label: "IronPDF 'using' Declaration", href: "/troubleshooting/ironpdf-using/" },
        { label: "Image Header Without Size Growth", href: "/troubleshooting/reduce-pdf-size-base64-headers-footers/" },
        { label: "Use ReadyToRun Compilation", href: "/troubleshooting/use-readytorun/" },
        { label: "ReadyToRun FailFast Crash", href: "/troubleshooting/readytorun-failfast/" },
        { label: "Slow Stamping on Large PDFs", href: "/troubleshooting/slow-stamping-large-pdfs/" },
      ] },
      { label: "Security, Signatures & Compliance", children: [
        { label: "Digital Signatures", href: "/troubleshooting/digital-signatures/" },
        { label: "Digital Signatures", href: "/troubleshooting/digital-signature-support/" },
        { label: "PDF/UA and PAC Validation", href: "/troubleshooting/pdfua-compliance/" },
        { label: "WCAG and PDF/UA", href: "/troubleshooting/wcag-and-pdf-ua/" },
        { label: "PDF File Versions", href: "/troubleshooting/pdf-version/" },
        { label: "IronPDF - Security CVE", href: "/troubleshooting/ironpdf-security-cve/" },
        { label: "Log4j", href: "/troubleshooting/log4j/" },
        { label: "Sophos DLL Load Block", href: "/troubleshooting/sophos-dynamicshellcode-detection/" },
        { label: "FIPS Compliance", href: "/troubleshooting/fips-compliance/" },
      ] },
      { label: "Exception Messages", children: [
        { label: "IronPDF Native Exception", href: "/troubleshooting/ironpdf-native-exception/" },
        { label: "Network service crashed, restarting service", href: "/troubleshooting/network-service-crashed-restarting-service/" },
        { label: "Managed Code After Thread State Destroyed", href: "/troubleshooting/managed-code-after-thread-state-destroyed/" },
        { label: "IronPDF can not open / parse a specific PDF file", href: "/troubleshooting/ironpdf-can-not-open-parse-a-specific-pdf-file/" },
        { label: "Non-ASCII Characters in File Path", href: "/troubleshooting/non-ascii-file-path/" },
        { label: "Pdfium Deployment Error", href: "/troubleshooting/pdfium-deployment-error/" },
        { label: "Engine Security Settings", href: "/troubleshooting/ironpdfengine-security-settings/" },
        { label: "Grpc.Core Build Errors", href: "/troubleshooting/grpc-core-build-errors/" },
      ] },
    ] },
    { ...row("API Reference"), href: '/object-reference/api/' },
  ],
  foot: {
    label: productMenuContent.docs.foot.label,
    icon: productMenuContent.docs.foot.icon as IconName,
    href: '/product-updates/changelog/',
    /* Figma 3115:2098. A link on the phone; the sidebar draws its pages. */
    sidebar: [
      { label: "Product Updates", icon: productMenuContent.docs.foot.icon as IconName, pages: [
        { label: "Changelog", href: "/product-updates/changelog/" },
        { label: "Milestones", href: "/product-updates/milestones/" },
        { label: "Milestone: Chrome Rendering", href: "/product-updates/milestones-chrome-rendering/" },
        { label: "Milestone: PDFium DOM", href: "/product-updates/milestones-pdfium-dom/" },
        { label: "Milestone: Compatibility", href: "/product-updates/milestones-compatibility/" },
        { label: "Milestone: Stability & Performance", href: "/product-updates/milestones-stability-performance/" },
        { label: "Milestone: PDF/A", href: "/product-updates/milestones-pdf-a/" },
        { label: "Milestone: PDF/A-3 & ZUGFeRD", href: "/product-updates/milestones-pdf-a3-zugferd/" },
      ] },
    ],
  },
};

const flat = (pages: DocsPage[] = []): string[] => pages.flatMap((p) => [...(p.href ? [p.href] : []), ...flat(p.children)]);
const folder = (href: string) => new URL(href, 'https://ironpdf.com').pathname.split('/')[1];

/**
 * The headers and pages DocsSidebar shows for one page: the section that page is
 * in, split as the section asks. A page in no section gets the first one. A page
 * two sections link to (/how-to/signing/ is also under Tutorials) belongs to the
 * one with more pages in its folder.
 */
export function docsArea(nav: DocsNav, current?: string): DocsSection[] {
  const areas = [...nav.sections, ...(nav.foot ? [nav.foot] : [])].filter((s) => s.pages?.length || s.sidebar?.length);
  const hrefs = (s: DocsSection) => [...flat(s.pages), ...(s.sidebar ?? []).flatMap((x) => flat(x.pages))];
  const near = (s: DocsSection) => hrefs(s).filter((h) => folder(h) === folder(current!)).length;
  const holding = current ? areas.filter((s) => hrefs(s).includes(current)) : [];
  const area = holding.length ? holding.reduce((a, b) => (near(b) > near(a) ? b : a)) : areas[0];
  return area ? (area.sidebar ?? [area]) : [];
}
