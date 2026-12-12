---
sessionId: session-261113-190129-ncmx
---

# Testing

### Test Strategy

Focused Chrome Headless tests in `src/app/features/subject-library.spec.ts`:

### Key Scenarios

1. **Empty API response shows no mock data** — When `paths()` and `subjects()` return empty arrays, the view should show "No learning paths available yet" instead of mock preview paths with fabricated progress.

2. **Section loading error preserves successful sections** — When `sections()` fails for one subject, sections from other subjects should remain visible. An error message should be displayed.

3. **Loading state during section fetch** — The loading indicator should remain visible while sections are being loaded, not disappear after paths/subjects resolve.

4. **Real data displays correctly** — When API returns paths, subjects, and sections, they should render without mock merging.

5. **Outside subjects still link correctly** — Subjects with `pathPlacement: 'OUTSIDE'` should still render with correct router links.

### Edge Cases

- API returns paths but no subjects
- API returns subjects but no paths
- Section loading fails for all subjects
- Verified skills loading fails (should not block path display)

# Delivery Steps

### ✓ Step 1: Fix SubjectLibraryView functional defects
Remove mock data fallbacks, fix section error handling, and correct loading state in SubjectLibraryView.

- Remove `previewPaths` and `mockLearningPaths` imports from `subject-library.component.ts`
- Change `displayPaths()` to return `this.paths()` directly (no mock fallback)
- Simplify `learningPaths()` to call `toLearningPath()` without mock merging logic
- Replace `forkJoin` for sections with individual requests so partial failures preserve successful data
- Add `sectionError` signal to track and display section loading errors
- Track section loading state separately; keep `loading()` true while sections are in flight
- Add section error display to the template (functional binding only)
- Update `subject-library.spec.ts` with tests: empty API shows no mock data, section error preserves others, loading state during section fetch
- Validate with test TypeScript compilation and development build

### ✓ Step 2: Add section error handling and loading state tests
Add focused tests to validate the fixed behavior and ensure no regressions.

- Test: empty API response shows 'No learning paths available yet' (no mock data)
- Test: section loading error for one subject preserves sections from other subjects
- Test: loading indicator remains visible while sections are loading
- Test: real data displays without mock merging
- Test: outside subjects render with correct router links
- Run focused Chrome Headless tests and validate TypeScript compilation