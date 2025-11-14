import React, { useState, useEffect } from 'react';
import {
  View,
  TextInput,
  Text,
  TouchableOpacity,
  Alert,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Animated,
  Dimensions,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { setDoc, doc } from 'firebase/firestore';
import { auth, db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

const { width, height } = Dimensions.get('window');

export default function Register() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('camarista'); // Cambiado: solo el nombre del rol
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const { user } = useAuth();

  // Animaciones
  const fadeAnim = useState(new Animated.Value(0))[0];
  const slideAnim = useState(new Animated.Value(50))[0];

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  // Si ya está autenticado, redirigir
  useEffect(() => {
    if (user) {
      router.replace('/');
    }
  }, [user]);

  const handleRegister = async () => {
    setErrorMessage('');

    if (!email || !password || !role) {
      setErrorMessage('Por favor, completa todos los campos.');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    setLoading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);

      // Guardar el rol en Firestore
      await setDoc(doc(db, 'users', userCredential.user.uid), {
        role,
        email,
        createdAt: new Date(),
      });

      Alert.alert(
        '¡Cuenta Creada!',
        'Tu cuenta ha sido registrada exitosamente.',
        [{ text: 'Continuar', style: 'default' }]
      );

      // CORRECCIÓN: Redirigir según el rol usando el grupo (roles)
      const routes: { [key: string]: string } = {
        'camarista': '/(roles)/camarista',
        'recepcionista': '/(roles)/recepcionista',
        'encargada': '/(roles)/encargada',
        'mantenimiento': '/(roles)/mantenimiento'
      };

      if (routes[role]) {
        console.log('Redirigiendo a:', routes[role]); // Para debug
        router.replace(routes[role] as any);
      } else {
        // Fallback si no encuentra la ruta
        router.replace('/');
      }

    } catch (error: any) {
      console.error('Error en registro:', error);

      let message = '';
      switch (error.code) {
        case 'auth/email-already-in-use':
          message = 'Este correo electrónico ya está registrado.';
          break;
        case 'auth/invalid-email':
          message = 'El formato del correo electrónico no es válido.';
          break;
        case 'auth/weak-password':
          message = 'La contraseña es demasiado débil.';
          break;
        case 'auth/operation-not-allowed':
          message = 'El registro no está habilitado. Contacta al administrador.';
          break;
        default:
          message = 'Error al crear la cuenta. Intenta nuevamente.';
      }
      setErrorMessage(message);
    } finally {
      setLoading(false);
    }
  };

  const getRoleDescription = (selectedRole: string) => {
    const descriptions: { [key: string]: string } = {
      'camarista': 'Encargado de la limpieza y preparación de habitaciones',
      'recepcionista': 'Atención al cliente, check-in/out y reservas',
      'encargada': 'Supervisión general y reportes del hotel',
      'mantenimiento': 'Reparaciones y mantenimiento de instalaciones'
    };
    return descriptions[selectedRole] || '';
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <Animated.View
          style={[
            styles.header,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }]
            }
          ]}
        >
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.push('/login')}
          >
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <View style={styles.iconContainer}>
            <Ionicons name="person-add" size={48} color="#fff" />
          </View>
          <Text style={styles.title}>Hotel Palacio Cantón</Text>
          <Text style={styles.subtitle}>Crear Nueva Cuenta</Text>
        </Animated.View>

        {/* Formulario */}
        <Animated.View
          style={[
            styles.formContainer,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }]
            }
          ]}
        >
          <View style={styles.formHeader}>
            <Text style={styles.formTitle}>Registro</Text>
            <Text style={styles.formSubtitle}>Completa tus datos</Text>
          </View>

          {/* Campo Email */}
          <View style={styles.inputContainer}>
            <Ionicons name="mail-outline" size={20} color="#666" style={styles.inputIcon} />
            <TextInput
              placeholder="Correo electrónico"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              style={styles.input}
              placeholderTextColor="#999"
            />
          </View>

          {/* Campo Contraseña */}
          <View style={styles.inputContainer}>
            <Ionicons name="lock-closed-outline" size={20} color="#666" style={styles.inputIcon} />
            <TextInput
              placeholder="Contraseña (mínimo 6 caracteres)"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              style={[styles.input, { flex: 1 }]}
              placeholderTextColor="#999"
            />
            <TouchableOpacity
              onPress={() => setShowPassword(!showPassword)}
              style={styles.eyeIcon}
            >
              <Ionicons
                name={showPassword ? "eye-off-outline" : "eye-outline"}
                size={20}
                color="#666"
              />
            </TouchableOpacity>
          </View>

          {/* CORRECCIÓN: Selector de Rol con valores correctos */}
          <View style={styles.roleSection}>
            <Text style={styles.roleLabel}>Selecciona tu rol:</Text>
            <View style={styles.pickerContainer}>
              <Picker
                selectedValue={role}
                onValueChange={(itemValue) => setRole(itemValue)}
                style={styles.picker}
                dropdownIconColor="#666"
              >
                {/* CORRECCIÓN: Valores son nombres de rol, no rutas */}
                <Picker.Item label="🧹 Camarista" value="camarista" />
                <Picker.Item label="💼 Recepcionista" value="recepcionista" />
                <Picker.Item label="👩‍💼 Encargada" value="encargada" />
                <Picker.Item label="🔧 Mantenimiento" value="mantenimiento" />
              </Picker>
            </View>
            <Text style={styles.roleDescription}>
              {getRoleDescription(role)}
            </Text>
          </View>

          {/* Mensaje de error */}
          {errorMessage ? (
            <View style={styles.errorContainer}>
              <Ionicons name="alert-circle" size={16} color="#dc2626" />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          {/* Botón de registro */}
          <TouchableOpacity
            style={[styles.registerButton, loading && styles.registerButtonDisabled]}
            onPress={handleRegister}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <Text style={styles.registerButtonText}>Crear Cuenta</Text>
                <Ionicons name="person-add" size={20} color="#fff" />
              </>
            )}
          </TouchableOpacity>

          {/* Enlace a login */}
          <View style={styles.loginLinkContainer}>
            <Text style={styles.loginText}>¿Ya tienes una cuenta? </Text>
            <TouchableOpacity onPress={() => router.push('/login')}>
              <Text style={styles.loginLink}>Inicia sesión</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>© 2024 Hotel Palacio Cantón</Text>
          <Text style={styles.footerSubtext}>Sistema seguro</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// Tus estilos permanecen igual...
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc"
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: "space-between",
    minHeight: height,
  },
  header: {
    alignItems: "center",
    paddingTop: height * 0.06,
    paddingBottom: 40,
    backgroundColor: "#1e3a8a",
  },
  backButton: {
    position: 'absolute',
    top: height * 0.06,
    left: 20,
    padding: 8,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#fff",
    textAlign: "center",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.8)",
    textAlign: "center",
  },
  formContainer: {
    backgroundColor: "#fff",
    marginHorizontal: 20,
    marginTop: -20,
    borderRadius: 24,
    padding: 32,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 10,
    },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
  },
  formHeader: {
    alignItems: "center",
    marginBottom: 32,
  },
  formTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#1e293b",
    marginBottom: 8,
  },
  formSubtitle: {
    fontSize: 14,
    color: "#64748b",
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    paddingHorizontal: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    height: 56,
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: "#1e293b",
    height: "100%",
  },
  eyeIcon: {
    padding: 4,
  },
  roleSection: {
    marginBottom: 16,
  },
  roleLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1e293b",
    marginBottom: 8,
  },
  pickerContainer: {
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginBottom: 8,
    overflow: 'hidden',
  },
  picker: {
    height: 56,
    color: "#1e293b",
  },
  roleDescription: {
    fontSize: 12,
    color: "#64748b",
    fontStyle: 'italic',
    textAlign: 'center',
  },
  errorContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fef2f2",
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#fecaca",
    marginBottom: 16,
  },
  errorText: {
    color: "#dc2626",
    marginLeft: 8,
    fontSize: 14,
    flex: 1,
  },
  registerButton: {
    backgroundColor: "#1e3a8a",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 12,
    marginTop: 8,
    shadowColor: "#1e3a8a",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  registerButtonDisabled: {
    backgroundColor: "#94a3b8",
    shadowOpacity: 0,
  },
  registerButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
    marginRight: 8,
  },
  loginLinkContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 24,
  },
  loginText: {
    color: "#64748b",
    fontSize: 14,
  },
  loginLink: {
    color: "#1e3a8a",
    fontSize: 14,
    fontWeight: "600",
  },
  footer: {
    alignItems: "center",
    paddingVertical: 24,
    paddingHorizontal: 20,
  },
  footerText: {
    color: "#64748b",
    fontSize: 12,
    marginBottom: 4,
  },
  footerSubtext: {
    color: "#94a3b8",
    fontSize: 10,
  },
});