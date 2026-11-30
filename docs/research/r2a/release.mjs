// Review-pinned release metadata, not aggregate counts and not request input.
// The byte records were derived from Git blobs at both the named edit and
// merged integration commits; the two sources and clean checkout were identical.
const files = Object.freeze({
  'catalog.schema.json': Object.freeze({bytes: 8354, sha256: '70cca996ea0e5703f2ec52b5377a6eec95c14c689abf871814a371d415c6d52c', gitBlob: '5e430c2fcb4945270a17ce0c575626ee94f25ce7'}),
  'taxonomy.json': Object.freeze({bytes: 3395, sha256: 'd1b459311fa6006cc1340f3bdd9ee1a8753add6a56e1c5130a81dd318b2dadd0', gitBlob: '90548e15ba326489c2a3142721663012ac3c80cd'}),
  'catalog/summary.json': Object.freeze({bytes: 2736, sha256: '44424bcdbab597285ba2e1a40c4202f6845181c39ce72e0956ae1f57f0faa0b5', gitBlob: '0e7def0820b64119fdb232fdd3c8f2a958e46f72'}),
  'catalog/001-028.jsonl': Object.freeze({bytes: 69803, sha256: '042ab1ac3fea39a7dab33dbc6cf0c63e4673ab044f8b936deffae2f76719ecfb', gitBlob: '221830b0a550fcf555040af20979bb707e4ce438'}),
  'catalog/029-056.jsonl': Object.freeze({bytes: 72560, sha256: '9ee0d47b7038132cbaac8e551d12bd779ff76f88c5f5d921684d1049db36a65c', gitBlob: '94c5ef2da9b66dd83313649f3ff227dada9640de'}),
  'catalog/057-084.jsonl': Object.freeze({bytes: 73116, sha256: 'e4df34bdaa087da112fd4ac5602255ffb4712c365ed394e10f0c6891fd032fde', gitBlob: 'dfbdd4907657141e14ad242dee50c77465aae372'}),
  'catalog/085-112.jsonl': Object.freeze({bytes: 79639, sha256: '8baca49e79cb5003d5564deacfe8ae95c99611679581c4ec7cdd35c9fa37bf5d', gitBlob: '68f4cb4dcb5b79beceda3ec7eba557700f1620fd'}),
  'catalog/113-140.jsonl': Object.freeze({bytes: 90214, sha256: 'ed21f95938d2c9b1a639c502e9b75ce91282975717e739892c0e79c4c1fc28ac', gitBlob: '2c55541fe9868a6a1c5f6a8391bb3c8a2609a1b9'}),
  'catalog/141-168.jsonl': Object.freeze({bytes: 96066, sha256: 'bf7bc51f86671910a723efbe7d165bedb0ba95230d6a9591d81aa13576447785', gitBlob: '409e8600654f694b7fd8b0175f57764345a412d1'}),
  'catalog/169-171.jsonl': Object.freeze({bytes: 14347, sha256: '5cfae4a52d562011639d7dab5900099a2f848999a93def26ec8166ee241e57ba', gitBlob: 'f43e169815a5d6705515b0693cddad74c23fed4b'}),
});

export const R1_RELEASE = Object.freeze({
  catalogVersion: 1,
  sourceBaseline: '981c0c5f402272c12470b9901545c094c27c222c',
  sourceTree: 'f0f7c9f416020101f00420a464fe3c66edbac9c0',
  commit: '2b890acdbb37b7c07f2ab1b911752130c3dad1b0',
  integratedCommit: 'b3a3469c03ffad9d4d3af0a457a0e65941f80c4e',
  releaseTree: 'c934f56ea880584be62c01cae30b657b55e649e0',
  dateJST: '2026-11-28',
  files,
});
