const path = require('node:path');

const leaflet = path.join(path.dirname(require.resolve('leaflet/package.json')), 'dist');
const cluster = path.join(path.dirname(require.resolve('leaflet.markercluster/package.json')), 'dist');
const three = path.dirname(require.resolve('three'));

module.exports = {
  'three.module.min.js': path.join(three, 'three.module.min.js'),
  'model-viewer.min.js': require.resolve('@google/model-viewer/dist/model-viewer.min.js'),
  'model-viewer-module.min.js': require.resolve('@google/model-viewer/dist/model-viewer-module.min.js'),
  'leaflet/leaflet.js': path.join(leaflet, 'leaflet.js'),
  'leaflet/leaflet.css': path.join(leaflet, 'leaflet.css'),
  'leaflet/LICENSE': path.join(leaflet, '../LICENSE'),
  'leaflet/images/layers.png': path.join(leaflet, 'images/layers.png'),
  'leaflet/images/layers-2x.png': path.join(leaflet, 'images/layers-2x.png'),
  'leaflet/images/marker-icon.png': path.join(leaflet, 'images/marker-icon.png'),
  'leaflet/images/marker-icon-2x.png': path.join(leaflet, 'images/marker-icon-2x.png'),
  'leaflet/images/marker-shadow.png': path.join(leaflet, 'images/marker-shadow.png'),
  'leaflet.markercluster/leaflet.markercluster.js': path.join(cluster, 'leaflet.markercluster.js'),
  'leaflet.markercluster/MarkerCluster.css': path.join(cluster, 'MarkerCluster.css'),
  'leaflet.markercluster/MarkerCluster.Default.css': path.join(cluster, 'MarkerCluster.Default.css'),
  'leaflet.markercluster/LICENSE': path.join(cluster, '../MIT-LICENCE.txt')
};
