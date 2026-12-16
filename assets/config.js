// Same Firebase project as Madunia (public web config — not a secret; security is in Firestore rules).
export const firebaseConfig = {
  apiKey: 'AIzaSyCvT_RW6GmTbVocwiYJPBzfCFoGuOrOM2Q',
  authDomain: 'mdunia-4de29.firebaseapp.com',
  projectId: 'mdunia-4de29',
  storageBucket: 'mdunia-4de29.firebasestorage.app',
  messagingSenderId: '787622730324',
  appId: '1:787622730324:web:9590ac753e74c033c5ebc1',
};

// Defaults until the admin saves settings in the portal.
export const brand = {
  name: 'Amer And Mannona Apps',
  phone: '+201011245647',
};

export const SDK = 'https://www.gstatic.com/firebasejs/11.0.2';
