// tools/world-builder.html is an alias for World Builder (the 2D level designer).
// It redirects to the single canonical tool page and keeps the query/hash.
require('./redirect-stub-check')({
  from: '/tools/world-builder.html',
  to: '/tools/level-designer.html',
  title: 'World Builder',
  selector: '#tilePalette'
});
