# Deriv.com UI Design System Analysis

A comprehensive breakdown of the design fundamentals, typography, color system, and UI components used on Deriv.com.

---

## Table of Contents

1. [Typography System](#typography-system)
2. [Color Palette](#color-palette)
3. [Spacing System](#spacing-system)
4. [Layout & Grid](#layout--grid)
5. [UI Components](#ui-components)
6. [Design Patterns](#design-patterns)
7. [Responsive Design](#responsive-design)
8. [Animations & Interactions](#animations--interactions)
9. [Visual Elements](#visual-elements)
10. [Technical Implementation](#technical-implementation)
11. [Design Principles](#design-principles)

---

## Typography System

### Font Families

#### 1. **Ubuntu (Primary Brand Font)**
- **Source**: Google Fonts / Self-hosted
- **Type**: Sans-serif
- **Usage**: Headings, body text, UI elements

**Available Weights:**
- **Light (300)** - Regular & Italic
- **Regular (400)** - Regular & Italic
- **Medium (500)** - Regular & Italic
- **Semi-Bold (600)** - Regular & Italic
- **Bold (700)** - Regular & Italic

**Font Files:**
```
Ubuntu:300,300italic
Ubuntu:400,400italic
Ubuntu:500,500italic
Ubuntu:600,600italic
Ubuntu:700,700italic
```

#### 2. **Inter (Secondary Interface Font)**
- **Source**: Google Fonts / Self-hosted
- **Type**: Sans-serif
- **Usage**: Data tables, technical elements, interface components

**Available Weights:**
- **Regular (400)**
- **Semi-Bold (600)**
- **Extra Bold (800)**

**Character Sets:**
- Cyrillic
- Latin (Regular, 600, 800)

**Font Files:**
```
inter-v18-cyrillic_latin-regular.woff2
inter-v18-cyrillic_latin-600.woff2
inter-v18-cyrillic_latin-800.woff2
```

#### 3. **Custom Deriv Icon Font**
- **File**: `deriv-v1.shared.39be4b122.m`
- **Usage**: Brand-specific icons, symbols, and custom glyphs

### Typography Scale

```css
/* Headings */
H1 (Hero): 
  - Font: Ubuntu Bold (700)
  - Size: 48-72px (Desktop), 32-40px (Mobile)
  - Line-height: 1.1-1.2
  - Letter-spacing: -0.5px

H2 (Section Headers):
  - Font: Ubuntu Semi-Bold (600)
  - Size: 32-48px (Desktop), 24-32px (Mobile)
  - Line-height: 1.2-1.3
  - Letter-spacing: -0.3px

H3 (Card Titles):
  - Font: Ubuntu Medium (500)
  - Size: 24-32px (Desktop), 20-24px (Mobile)
  - Line-height: 1.3
  - Letter-spacing: -0.2px

H4 (Subsections):
  - Font: Ubuntu Medium (500)
  - Size: 20-24px
  - Line-height: 1.4

H5 (Small Headers):
  - Font: Ubuntu Medium (500)
  - Size: 16-18px
  - Line-height: 1.4

/* Body Text */
Body Large:
  - Font: Ubuntu Regular (400)
  - Size: 18px
  - Line-height: 1.6

Body Regular:
  - Font: Ubuntu Regular (400)
  - Size: 16px
  - Line-height: 1.6

Body Small:
  - Font: Ubuntu Regular (400)
  - Size: 14px
  - Line-height: 1.5

/* UI Elements */
Button Text:
  - Font: Ubuntu Medium/Semi-Bold (500-600)
  - Size: 16px
  - Line-height: 1.2
  - Letter-spacing: 0.3px

Link Text:
  - Font: Ubuntu Regular (400)
  - Size: 16px
  - Line-height: 1.5
  - Text-decoration: underline on hover

Caption/Meta:
  - Font: Ubuntu Light/Regular (300-400)
  - Size: 12-14px
  - Line-height: 1.4
```

---

## Color Palette

### Primary Colors

```css
/* Brand Red */
--primary-red: #FF444F;
--primary-red-hover: #E63946;
--primary-red-light: #FF6B76;
--primary-red-dark: #D62839;

/* Dark Backgrounds */
--bg-dark-primary: #0E0E0E;
--bg-dark-secondary: #1A1A1A;
--bg-dark-tertiary: #242424;

/* White/Light */
--white: #FFFFFF;
--bg-light-primary: #F5F5F5;
--bg-light-secondary: #FAFAFA;
```

### Secondary Colors

```css
/* Success */
--success-green: #4BB543;
--success-light: #6FD564;
--success-dark: #3A9234;

/* Warning */
--warning-yellow: #FFA500;
--warning-light: #FFB733;
--warning-dark: #E69500;

/* Error */
--error-red: #D32F2F;
--error-light: #EF5350;
--error-dark: #C62828;

/* Info */
--info-blue: #2196F3;
--info-light: #42A5F5;
--info-dark: #1976D2;
```

### Neutral Colors (Grayscale)

```css
--gray-50: #FAFAFA;
--gray-100: #F5F5F5;
--gray-200: #EEEEEE;
--gray-300: #E0E0E0;
--gray-400: #BDBDBD;
--gray-500: #9E9E9E;
--gray-600: #757575;
--gray-700: #616161;
--gray-800: #424242;
--gray-900: #212121;
```

### Text Colors

```css
--text-primary: #212121;
--text-secondary: #666666;
--text-tertiary: #999999;
--text-disabled: #CCCCCC;
--text-inverse: #FFFFFF;
```

### Border Colors

```css
--border-light: #E0E0E0;
--border-medium: #CCCCCC;
--border-dark: #999999;
--border-focus: #FF444F;
```

---

## Spacing System

Based on **8px grid system** for consistency.

```css
/* Spacing Scale */
--space-xs: 4px;    /* 0.5x */
--space-s: 8px;     /* 1x */
--space-m: 16px;    /* 2x */
--space-l: 24px;    /* 3x */
--space-xl: 32px;   /* 4x */
--space-2xl: 48px;  /* 6x */
--space-3xl: 64px;  /* 8x */
--space-4xl: 96px;  /* 12x */
--space-5xl: 128px; /* 16x */

/* Component Spacing */
--padding-button: 16px 32px;
--padding-input: 12px 16px;
--padding-card: 24px;
--padding-card-large: 32px;
--padding-section: 64px 0;
--padding-container: 0 16px; /* Mobile */
--padding-container-desktop: 0 24px;

/* Gaps */
--gap-xs: 8px;
--gap-s: 16px;
--gap-m: 24px;
--gap-l: 32px;
--gap-xl: 48px;
```

---

## Layout & Grid

### Container System

```css
/* Container Widths */
--container-sm: 640px;
--container-md: 768px;
--container-lg: 1024px;
--container-xl: 1200px;
--container-2xl: 1440px;

/* Container Padding */
.container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 16px; /* Mobile */
}

@media (min-width: 768px) {
  .container {
    padding: 0 24px;
  }
}
```

### Grid System

```css
/* 12-Column Grid */
.grid {
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  gap: 24px;
}

/* Common Grid Patterns */
.grid-2-cols { grid-template-columns: repeat(2, 1fr); }
.grid-3-cols { grid-template-columns: repeat(3, 1fr); }
.grid-4-cols { grid-template-columns: repeat(4, 1fr); }

/* Responsive Grid */
@media (max-width: 768px) {
  .grid-2-cols,
  .grid-3-cols,
  .grid-4-cols {
    grid-template-columns: 1fr;
  }
}
```

### Breakpoints

```css
/* Mobile First Breakpoints */
--breakpoint-xs: 320px;
--breakpoint-sm: 480px;
--breakpoint-md: 768px;
--breakpoint-lg: 1024px;
--breakpoint-xl: 1280px;
--breakpoint-2xl: 1440px;

/* Media Query Usage */
/* Mobile: Default (< 768px) */
/* Tablet: 768px - 1024px */
/* Desktop: > 1024px */
/* Wide: > 1440px */
```

---

## UI Components

### Buttons

#### Primary Button
```css
.btn-primary {
  background: #FF444F;
  color: #FFFFFF;
  font-family: 'Ubuntu', sans-serif;
  font-weight: 500;
  font-size: 16px;
  padding: 14px 32px;
  border-radius: 4px;
  border: none;
  cursor: pointer;
  transition: all 0.3s ease;
  height: 48px;
  min-width: 120px;
}

.btn-primary:hover {
  background: #E63946;
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(255, 68, 79, 0.3);
}

.btn-primary:active {
  transform: translateY(0);
}
```

#### Secondary Button
```css
.btn-secondary {
  background: transparent;
  color: #FF444F;
  border: 2px solid #FF444F;
  font-family: 'Ubuntu', sans-serif;
  font-weight: 500;
  font-size: 16px;
  padding: 12px 32px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.3s ease;
  height: 48px;
}

.btn-secondary:hover {
  background: #FF444F;
  color: #FFFFFF;
}
```

#### Ghost Button
```css
.btn-ghost {
  background: transparent;
  color: #666666;
  border: none;
  font-family: 'Ubuntu', sans-serif;
  font-weight: 400;
  font-size: 16px;
  padding: 12px 24px;
  cursor: pointer;
  transition: color 0.3s ease;
}

.btn-ghost:hover {
  color: #FF444F;
}
```

### Input Fields

```css
.input {
  width: 100%;
  height: 48px;
  padding: 12px 16px;
  font-family: 'Ubuntu', sans-serif;
  font-size: 16px;
  color: #212121;
  background: #FFFFFF;
  border: 1px solid #CCCCCC;
  border-radius: 4px;
  transition: all 0.3s ease;
}

.input:focus {
  outline: none;
  border-color: #FF444F;
  box-shadow: 0 0 0 3px rgba(255, 68, 79, 0.1);
}

.input::placeholder {
  color: #999999;
}

.input:disabled {
  background: #F5F5F5;
  cursor: not-allowed;
}
```

### Cards

```css
.card {
  background: #FFFFFF;
  border-radius: 8px;
  padding: 24px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  transition: all 0.3s ease;
}

.card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
}

.card-large {
  padding: 32px;
  border-radius: 12px;
}

/* Dark Card Variant */
.card-dark {
  background: #1A1A1A;
  color: #FFFFFF;
}
```

### Navigation

```css
.navbar {
  position: fixed;
  top: 0;
  width: 100%;
  height: 64px;
  background: #FFFFFF;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
  z-index: 1000;
}

.nav-link {
  font-family: 'Ubuntu', sans-serif;
  font-weight: 500;
  font-size: 16px;
  color: #212121;
  padding: 8px 16px;
  transition: color 0.3s ease;
}

.nav-link:hover {
  color: #FF444F;
}

.nav-link.active {
  color: #FF444F;
  border-bottom: 2px solid #FF444F;
}
```

### Badges & Labels

```css
.badge {
  display: inline-block;
  padding: 4px 12px;
  border-radius: 16px;
  font-family: 'Ubuntu', sans-serif;
  font-weight: 500;
  font-size: 12px;
  line-height: 1;
}

.badge-success {
  background: #E8F5E9;
  color: #2E7D32;
}

.badge-warning {
  background: #FFF3E0;
  color: #E65100;
}

.badge-error {
  background: #FFEBEE;
  color: #C62828;
}
```

### Icons

```css
/* Icon Sizes */
.icon-xs { width: 16px; height: 16px; }
.icon-s { width: 20px; height: 20px; }
.icon-m { width: 24px; height: 24px; }
.icon-l { width: 32px; height: 32px; }
.icon-xl { width: 48px; height: 48px; }

/* Icon Colors */
.icon-primary { color: #FF444F; }
.icon-secondary { color: #666666; }
.icon-success { color: #4BB543; }
```

---

## Design Patterns

### Border Radius Scale

```css
--radius-xs: 2px;
--radius-s: 4px;
--radius-m: 8px;
--radius-l: 12px;
--radius-xl: 16px;
--radius-2xl: 24px;
--radius-full: 9999px; /* Perfect circle/pill */
```

### Shadow Scale

```css
/* Elevation Shadows */
--shadow-xs: 0 1px 2px rgba(0, 0, 0, 0.05);
--shadow-s: 0 2px 4px rgba(0, 0, 0, 0.08);
--shadow-m: 0 2px 8px rgba(0, 0, 0, 0.1);
--shadow-l: 0 4px 16px rgba(0, 0, 0, 0.12);
--shadow-xl: 0 8px 32px rgba(0, 0, 0, 0.15);
--shadow-2xl: 0 16px 48px rgba(0, 0, 0, 0.2);

/* Colored Shadows */
--shadow-primary: 0 4px 12px rgba(255, 68, 79, 0.3);
--shadow-success: 0 4px 12px rgba(75, 181, 67, 0.3);
```

### Z-Index Scale

```css
--z-base: 0;
--z-dropdown: 100;
--z-sticky: 200;
--z-fixed: 300;
--z-modal-backdrop: 400;
--z-modal: 500;
--z-popover: 600;
--z-tooltip: 700;
--z-notification: 800;
```

---

## Responsive Design

### Mobile-First Strategy

```css
/* Base Styles (Mobile) */
.hero-title {
  font-size: 32px;
  line-height: 1.2;
}

/* Tablet */
@media (min-width: 768px) {
  .hero-title {
    font-size: 48px;
  }
}

/* Desktop */
@media (min-width: 1024px) {
  .hero-title {
    font-size: 64px;
  }
}

/* Wide Desktop */
@media (min-width: 1440px) {
  .hero-title {
    font-size: 72px;
  }
}
```

### Touch Targets

```css
/* Minimum Touch Target: 44x44px (iOS/Android) */
.touch-target {
  min-width: 44px;
  min-height: 44px;
  padding: 12px;
}

/* Button Touch Optimization */
.btn-mobile {
  height: 48px;
  padding: 14px 24px;
  font-size: 16px; /* Minimum 16px to prevent zoom on iOS */
}
```

---

## Animations & Interactions

### Transition Timing

```css
/* Duration */
--transition-fast: 150ms;
--transition-base: 300ms;
--transition-slow: 500ms;

/* Easing Functions */
--ease-in: cubic-bezier(0.4, 0, 1, 1);
--ease-out: cubic-bezier(0, 0, 0.2, 1);
--ease-in-out: cubic-bezier(0.4, 0, 0.2, 1);
--ease-sharp: cubic-bezier(0.4, 0, 0.6, 1);
```

### Common Animations

```css
/* Fade In */
@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* Slide Up */
@keyframes slideUp {
  from {
    transform: translateY(100%);
  }
  to {
    transform: translateY(0);
  }
}

/* Scale In */
@keyframes scaleIn {
  from {
    transform: scale(0.9);
    opacity: 0;
  }
  to {
    transform: scale(1);
    opacity: 1;
  }
}

/* Hover Lift Effect */
.lift-on-hover {
  transition: transform 0.3s ease, box-shadow 0.3s ease;
}

.lift-on-hover:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
}
```

### Scroll Animations

```css
/* Fade in on scroll */
.fade-in-scroll {
  opacity: 0;
  transform: translateY(40px);
  transition: opacity 0.6s ease, transform 0.6s ease;
}

.fade-in-scroll.visible {
  opacity: 1;
  transform: translateY(0);
}
```

---

## Visual Elements

### Hero Section

```css
.hero {
  position: relative;
  min-height: 600px;
  display: flex;
  align-items: center;
  background: linear-gradient(135deg, #0E0E0E 0%, #1A1A1A 100%);
  overflow: hidden;
}

.hero-content {
  position: relative;
  z-index: 2;
  max-width: 600px;
}

.hero-title {
  font-family: 'Ubuntu', sans-serif;
  font-weight: 700;
  font-size: 64px;
  line-height: 1.1;
  color: #FFFFFF;
  margin-bottom: 24px;
}

.hero-subtitle {
  font-size: 18px;
  color: #CCCCCC;
  margin-bottom: 32px;
}
```

### Statistics Display

```css
.stat-item {
  text-align: center;
  padding: 24px;
}

.stat-number {
  font-family: 'Ubuntu', sans-serif;
  font-weight: 700;
  font-size: 48px;
  color: #FF444F;
  line-height: 1;
  margin-bottom: 8px;
}

.stat-label {
  font-size: 14px;
  color: #666666;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}
```

### Trust Badges

```css
.trust-badge {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  padding: 16px 24px;
  background: #FFFFFF;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.trust-badge-icon {
  width: 40px;
  height: 40px;
}

.trust-badge-text {
  font-weight: 500;
  color: #212121;
}
```

---

## Technical Implementation

### Font Loading Strategy

```html
<!-- Preconnect to Font CDN -->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>

<!-- Font Loading with Display Swap -->
<link href="https://fonts.googleapis.com/css2?family=Ubuntu:wght@300;400;500;600;700&display=swap" rel="stylesheet">
```

```css
/* Self-hosted Fonts */
@font-face {
  font-family: 'Ubuntu';
  src: url('/fonts/ubuntu-regular.woff2') format('woff2');
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}

@font-face {
  font-family: 'Inter';
  src: url('/fonts/inter-v18-cyrillic_latin-regular.woff2') format('woff2');
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}
```

### Image Optimization

```html
<!-- Modern Image Formats -->
<picture>
  <source srcset="image.webp" type="image/webp">
  <source srcset="image.jpg" type="image/jpeg">
  <img src="image.jpg" alt="Description" loading="lazy">
</picture>

<!-- Responsive Images -->
<img 
  srcset="image-320w.jpg 320w,
          image-640w.jpg 640w,
          image-1280w.jpg 1280w"
  sizes="(max-width: 768px) 100vw, 50vw"
  src="image-640w.jpg"
  alt="Description"
  loading="lazy"
>
```

### Performance Considerations

```css
/* Hardware Acceleration */
.accelerated {
  transform: translateZ(0);
  will-change: transform;
}

/* Reduce Motion for Accessibility */
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

---

## Design Principles

### 1. **Hierarchy & Clarity**
- Clear visual hierarchy using size, weight, and color
- Important CTAs stand out with primary red color
- Generous white space prevents clutter
- Scannable content with clear headings

### 2. **Consistency**
- Uniform spacing using 8px grid system
- Consistent component styling throughout
- Predictable interaction patterns
- Reusable design tokens

### 3. **Trust & Credibility**
- Awards and certifications prominently displayed
- Real customer testimonials with Trustpilot integration
- Transparent regulatory information
- Clear security messaging

### 4. **Accessibility**
- WCAG 2.1 AA compliance
- High contrast ratios (4.5:1 minimum)
- Keyboard navigation support
- Screen reader friendly markup
- Touch-friendly targets (44px minimum)

### 5. **Performance**
- Optimized images (WebP, lazy loading)
- Efficient font loading (WOFF2, font-display: swap)
- Minimal JavaScript
- CSS-based animations
- CDN delivery

### 6. **Mobile-First**
- Responsive design from 320px upward
- Touch-optimized interactions
- Progressive enhancement
- Adaptive layouts

### 7. **Conversion-Focused**
- Clear CTAs above the fold
- Strategic placement of trust signals
- Minimal friction in user journey
- Social proof integration

### 8. **Internationalization**
- 17+ language support
- RTL (Right-to-Left) language support
- Localized content
- Cultural sensitivity

---

## Component Examples

### Feature Card Component

```html
<div class="feature-card">
  <div class="feature-icon">
    <svg><!-- Icon --></svg>
  </div>
  <h3 class="feature-title">Feature Title</h3>
  <p class="feature-description">
    Description of the feature and its benefits.
  </p>
  <a href="#" class="feature-link">Learn more →</a>
</div>
```

```css
.feature-card {
  background: #FFFFFF;
  border-radius: 12px;
  padding: 32px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  transition: all 0.3s ease;
}

.feature-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
}

.feature-icon {
  width: 64px;
  height: 64px;
  background: linear-gradient(135deg, #FF444F, #E63946);
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}

.feature-title {
  font-family: 'Ubuntu', sans-serif;
  font-weight: 600;
  font-size: 24px;
  color: #212121;
  margin-bottom: 12px;
}

.feature-description {
  font-size: 16px;
  color: #666666;
  line-height: 1.6;
  margin-bottom: 16px;
}

.feature-link {
  color: #FF444F;
  font-weight: 500;
  text-decoration: none;
  transition: color 0.3s ease;
}

.feature-link:hover {
  color: #E63946;
}
```

### Testimonial Card

```html
<div class="testimonial-card">
  <div class="testimonial-rating">
    ★★★★★
  </div>
  <p class="testimonial-text">
    "Quote from customer testimonial..."
  </p>
  <div class="testimonial-author">
    <strong>Customer Name</strong>
  </div>
</div>
```

```css
.testimonial-card {
  background: #FFFFFF;
  border-radius: 8px;
  padding: 24px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.testimonial-rating {
  color: #FFB800;
  font-size: 20px;
  margin-bottom: 16px;
}

.testimonial-text {
  font-size: 16px;
  color: #212121;
  line-height: 1.6;
  margin-bottom: 16px;
  font-style: italic;
}

.testimonial-author {
  font-size: 14px;
  color: #666666;
}
```

---

## Additional Resources

### Design Tools
- **Design System**: Webflow-based CMS
- **Icon Library**: Custom Deriv icon font + SVG
- **Image CDN**: `cdn.prod.website-files.com`
- **Analytics**: Trustpilot integration

### Browser Support
- Chrome (last 2 versions)
- Firefox (last 2 versions)
- Safari (last 2 versions)
- Edge (last 2 versions)
- Mobile browsers (iOS Safari, Chrome Mobile)

### Accessibility Standards
- WCAG 2.1 Level AA compliance
- Semantic HTML5 markup
- ARIA labels and roles
- Keyboard navigation
- Screen reader support

---

## Summary

Deriv.com employs a **professional, conversion-focused design system** built on:

1. **Ubuntu** as the primary brand font (flexible weight system)
2. **Inter** for technical and interface elements
3. **Red (#FF444F)** as the primary brand color for CTAs and accents
4. **8px grid system** for consistent spacing
5. **Mobile-first responsive design** with clear breakpoints
6. **Card-based modular layouts** for flexibility
7. **Trust-building elements** (awards, testimonials, statistics)
8. **High performance** (optimized images, efficient fonts)
9. **Strong accessibility** (WCAG AA compliance)
10. **Clear conversion paths** with strategic CTA placement

This design system prioritizes **trust, clarity, and conversion** while maintaining **technical excellence** and **accessibility standards**.

---

**Last Updated**: February 2026  
**Analysis Source**: https://deriv.com/
