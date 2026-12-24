import { initializeApp } from "firebase/app";
import {
  browserLocalPersistence,
  browserSessionPersistence,
  connectAuthEmulator,
  getAuth,
  GithubAuthProvider,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut,
  type Auth,
} from "firebase/auth";
import {
  githubPhotoUrl,
  type FirebaseConfig,
  type LearningService,
} from "./account";

type AccountAccess = Pick<LearningService, "observe" | "login" | "logout"> & {
  auth: Auth;
};
let connection: AccountAccess | undefined;

export function connectAuth(config: FirebaseConfig): AccountAccess {
  if (connection) return connection;
  const { apiKey, authDomain, projectId, appId, emulator } = config;
  const auth = getAuth(
    initializeApp(
      { apiKey, authDomain, projectId, appId },
      "eagledocs-learning",
    ),
  );
  auth.languageCode = "he";
  if (emulator) connectAuthEmulator(auth, "http://127.0.0.1:9099");

  connection = {
    auth,
    observe: (listener) =>
      onAuthStateChanged(auth, (current) => {
        listener(
          current
            ? {
                uid: current.uid,
                name: current.displayName || "חבר/ת EagleDocs",
                photoUrl: githubPhotoUrl(current.providerData),
              }
            : null,
        );
      }),
    async login(remember) {
      await setPersistence(
        auth,
        remember ? browserLocalPersistence : browserSessionPersistence,
      );
      await signInWithPopup(auth, new GithubAuthProvider());
    },
    logout: () => signOut(auth),
  };
  return connection;
}
