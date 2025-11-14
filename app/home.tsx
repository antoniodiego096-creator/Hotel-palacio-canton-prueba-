import React, { useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { auth, db } from "../firebase/config";

import { doc, getDoc } from 'firebase/firestore';

export default function HomeRedirect() {
  useEffect(() => {
    const redirectByRole = async () => {
      const user = auth.currentUser;
      if (!user) {
        router.replace('/login');
        return;
      }

      try {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        const role = userDoc.exists() ? userDoc.data().role : null;

        if (role) {
          router.replace(`/roles/${role.toLowerCase()}`);
        } else {
          router.replace('/unauthorized');
        }
      } catch (error) {
        console.error("Error al obtener rol:", error);
        router.replace('/unauthorized');
      }
    };

    redirectByRole();
  }, []);

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
      <ActivityIndicator size="large" />
    </View>
  );
}
