import manifest from '../course-packs/growth-delivery.json' with {type:'json'};

export const withdrawnPracticeVersions = manifest.withdrawn;

export function isWithdrawnPractice(id, version) {
  return Object.hasOwn(manifest.withdrawn,id) && manifest.withdrawn[id].includes(version);
}

export function practiceDelivery(id, version) {
  const receipt = Object.hasOwn(manifest.delivery,id) ? manifest.delivery[id] : null;
  return receipt?.version === version ? receipt : null;
}
