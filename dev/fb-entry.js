export {initializeApp} from 'firebase/app';
export {getAuth, onAuthStateChanged, signInAnonymously, signInWithEmailAndPassword, signOut, connectAuthEmulator} from 'firebase/auth';
export {initializeFirestore, getFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator, doc, getDoc, setDoc, collection, onSnapshot, query, where, writeBatch} from 'firebase/firestore';
