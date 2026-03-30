// Camera Mapping Tool - Shared configuration and helpers
// Uses window.CMT namespace for file:// compatibility (no modules)

window.CMT = window.CMT || {};

// ============ DEFAULT PRICES ============
window.CMT.DEFAULT_CAMERA_PRICE = 1500;
window.CMT.DEFAULT_SWITCH_PRICE = 1600;
window.CMT.DEFAULT_NVR_PRICE = 3000;
window.CMT.DEFAULT_ACCESS_CONTROL_PRICE = 500;
window.CMT.defaultPinScale = 1;

// ============ UBIQUITI CAMERA CATALOG ============
// Image base: append ?w=64&q=75 for small pin icons
window.CMT.UBIQUITI_CDN = 'https://cdn.ecomm.ui.com/products';
window.CMT.UBIQUITI_CAMERAS = [
    // PTZ
    { name: 'G6 PTZ', sku: 'UVC-G6-PTZ', price: 399, category: 'PTZ',
      img: '8b0777b6-851e-45f8-b4d2-b98b598c1ebc/117bc92a-0154-43fe-9db4-59ba8be2ed3f.png' },
    { name: 'AI PTZ Industrial', sku: 'UVC-AI-PTZ', price: 1299, category: 'PTZ',
      img: 'be9d2241-a2db-4a66-bba5-f6cbe4703165/ea8cb7bc-08e1-45f4-9329-798fde380f91.png' },
    { name: 'AI PTZ Precision', sku: 'UVC-AI-PTZ-Precision', price: 1999, category: 'PTZ',
      img: '188dd3fc-5988-4878-81c5-473f9dcdf017/d56c85a3-ff72-496f-a3fc-785ebad7a5b5.png' },
    { name: 'G5 PTZ', sku: 'UVC-G5-PTZ', price: 299, category: 'PTZ',
      img: 'e3cbecf3-07dc-4f09-82e1-b88dca942d7a/f853df6e-2252-4da1-b4a9-38dc327a67ef.png' },
    // Dome & Turret
    { name: 'G6 Pro Turret', sku: 'UVC-G6-Pro-Turret', price: 479, category: 'Dome & Turret',
      img: '26e646b0-09d9-4f83-b9a2-398f55f31f28/41e24777-f317-4931-9ac3-d33b7eb39972.png' },
    { name: 'G6 Pro Dome', sku: 'UVC-G6-Pro-Dome', price: 499, category: 'Dome & Turret',
      img: 'ed2301d1-7bc1-4569-b257-0ed1df0ed4d5/a695c111-28c9-4b90-a73c-8352dc104bfd.png' },
    { name: 'G6 Turret', sku: 'UVC-G6-Turret', price: 199, category: 'Dome & Turret',
      img: 'cc0e6f23-b53b-45b5-bff5-faf69f4fbf30/40f697ee-d5c1-4e96-b418-1c642ab1ea19.png' },
    { name: 'G6 Dome', sku: 'UVC-G6-Dome', price: 279, category: 'Dome & Turret',
      img: '2f241968-e3be-42c2-98fc-7d879b360d25/1e661d71-79eb-4f79-9f17-2199b3655bb4.png' },
    { name: 'G6 Pro 360', sku: 'UVC-G6-Pro-360', price: 499, category: 'Dome & Turret',
      img: '43852c61-28db-41fd-8907-c283fffa41af/7db1cc7a-d786-4e90-8dc7-511dcb5f40d1.png' },
    { name: 'AI Multi Sensor 4', sku: 'UVC-AI-MS-4', price: 1799, category: 'Dome & Turret',
      img: '06bfe79f-2abf-46fd-8810-b12ed69f6375/d29dfaad-19d9-4126-86b6-f8dce04b7145.png' },
    { name: 'G5 Turret Ultra', sku: 'UVC-G5-Turret-Ultra', price: 129, category: 'Dome & Turret',
      img: '54f9bb29-40b8-4dac-9b1c-7ccf0e303aa5/4291a8f4-7390-4bb6-9190-8953739a0a92.png' },
    { name: 'G6 180', sku: 'UVC-G6-180', price: 299, category: 'Dome & Turret',
      img: 'c2196251-739c-43d0-b840-567a732cd7ef/cc48eefc-2995-4d40-add0-7a36f9e2325e.png' },
    { name: 'AI Turret', sku: 'UVC-AI-Turret', price: 399, category: 'Dome & Turret',
      img: '995b6a91-fab1-4c15-b5b9-6dfdede19bab/781cbab2-de3b-4aa5-a2e1-3c6ac570d520.png' },
    { name: 'AI Dome', sku: 'UVC-AI-Dome', price: 399, category: 'Dome & Turret',
      img: '1d22f247-f5bb-40ce-a465-5d885760f335/97f18708-5a3c-413b-9616-7987771de399.png' },
    { name: 'AI 360', sku: 'UVC-AI-360', price: 399, category: 'Dome & Turret',
      img: '509a3a6f-f6d1-4a62-962c-b42e33d4955d/6e6aaa5b-9687-4bde-ad71-36c1493e521c.png' },
    { name: 'G5 Dome Ultra', sku: 'UVC-G5-Dome-Ultra', price: 129, category: 'Dome & Turret',
      img: 'c2eb7a6f-7d6a-4b84-b1bd-7dc54e26c4e2/6417969a-f091-4db6-a8dc-7f7226e5968c.png' },
    { name: 'G5 Dome', sku: 'UVC-G5-Dome', price: 179, category: 'Dome & Turret',
      img: '1c20460a-b90b-4430-bbf1-8adf26ec2122/46b73c63-f1fb-4b07-844e-fa3315bb0327.png' },
    // Bullet
    { name: 'G6 Pro Bullet', sku: 'UVC-G6-Pro-Bullet', price: 479, category: 'Bullet',
      img: 'c48d3ada-c223-4a2b-98f3-2bb55c3b1a11/69792922-3944-41ab-a386-2059b23a6b1b.png' },
    { name: 'G6 Bullet', sku: 'UVC-G6-Bullet', price: 199, category: 'Bullet',
      img: '5dc40311-0e08-4eaa-b901-472cc707b436/4dee8c08-78b7-418f-ab85-01329267c062.png' },
    { name: 'AI LPR', sku: 'UVC-AI-LPR', price: 499, category: 'Bullet',
      img: 'ad7cda21-71d0-4d92-a97e-93a0050b15ff/1fc68e16-2c0a-42bc-91ed-2b9e01a15316.png' },
    { name: 'AI DSLR', sku: 'UVC-AI-DSLR', price: 1499, category: 'Bullet',
      img: '33b6a065-bb4f-4776-a701-991332d3d9ab/e883b766-503e-446b-be0e-cdd2e1caa575.png' },
    { name: 'AI Pro', sku: 'UVC-AI-Pro', price: 499, category: 'Bullet',
      img: '3b2997e9-38a5-499b-9b01-28acaf9bf6b7/3b579101-bfac-4a57-987b-f06d5fb9a3fd.png' },
    { name: 'G5 Pro', sku: 'UVC-G5-Pro', price: 379, category: 'Bullet',
      img: '38dd06cd-7c6b-4d6e-8e64-981d504d468f/53e6f4ff-bf2d-43f2-bc40-efce98a8046c.png' },
    { name: 'G5 Bullet', sku: 'UVC-G5-Bullet', price: 129, category: 'Bullet',
      img: '48ca8dea-109e-4d35-af46-b7ad03764207/0cd9d5ff-af60-45bd-a01f-b0fb050e76bb.png' },
    // Compact
    { name: 'G6 Instant', sku: 'UVC-G6-INS', price: 179, category: 'Compact',
      img: '16382cd9-95ca-4c26-ae58-3f2cf02c8b75/ac0e2657-769a-4921-ab11-c4eaa9584c13.png' },
    { name: 'G5 Flex', sku: 'UVC-G5-Flex', price: 129, category: 'Compact',
      img: 'af685346-47c7-41cf-a3c8-71ab26608dcd/c8249de8-79af-4b9b-8566-fdaedf6917b9.png' },
    { name: 'G4 Instant', sku: 'UVC-G4-INS', price: 99, category: 'Compact',
      img: '45dbdf62-8b0c-4283-aeb9-34d8597e0154/48d5f7c7-c1dc-4118-80ce-c9e226a36d04.png' },
    { name: 'AI Theta Audio', sku: 'UVC-AI-Theta-Audio', price: 69, category: 'Compact',
      img: 'e445b7fe-9bd4-47a7-9e2a-bf91f2cfee4a/b614ae39-dc9f-4b1d-9498-7422a338652d.png' },
    // Doorbell
    { name: 'G4 Doorbell Pro PoE Kit', sku: 'UVC-G4-Doorbell-Pro-PoE-Kit', price: 379, category: 'Doorbell',
      img: '217c2677-ceb5-4908-8953-792cdc72fd32/53757abd-20a1-42c5-bc98-7f0ba210a2b2.png' },
    { name: 'Doorbell Lite', sku: 'UVC-Doorbell-B', price: 99, category: 'Doorbell',
      img: 'cc3293dc-3fe5-48a6-87c1-ea1ea940f33c/d0ccc0e4-64a3-4d4a-85f6-341cd76310ea.png' },
];

// ============ HELPER FUNCTIONS ============
window.CMT.isCameraType = function(type) {
    return type === 'camera' || type === 'existing-camera';
};

window.CMT.isAccessControlType = function(type) {
    return type === 'access-control' || type === 'existing-access-control';
};
