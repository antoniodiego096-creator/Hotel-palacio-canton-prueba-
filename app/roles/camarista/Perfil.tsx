import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
  Modal,
  TextInput,
  ActivityIndicator
} from "react-native";
import { signOut, updatePassword, updateProfile, EmailAuthProvider, reauthenticateWithCredential } from "firebase/auth";
import { auth, db } from "../../../firebase/config";
import { router } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import { doc, getDoc, updateDoc } from "firebase/firestore";

// Función de alerta compatible con web
const showAlert = (title: string, message: string, onConfirm?: () => void) => {
  if (typeof window !== 'undefined' && window.confirm) {
    const result = window.confirm(`${title}\n\n${message}`);
    if (result && onConfirm) {
      onConfirm();
    }
  } else {
    Alert.alert(
      title,
      message,
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Aceptar", onPress: onConfirm }
      ]
    );
  }
};

export default function PerfilCamarista() {
  const [user, setUser] = useState(auth.currentUser);
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [nameModalVisible, setNameModalVisible] = useState(false);
  const [passwordModalVisible, setPasswordModalVisible] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [userName, setUserName] = useState("");
  const [tempUserName, setTempUserName] = useState("");

  useEffect(() => {
    loadUserData();
  }, []);

  const loadUserData = async () => {
    if (!user) return;

    try {
      const userDoc = await getDoc(doc(db, "users", user.uid));
      if (userDoc.exists()) {
        setUserData(userDoc.data());
        setUserName(userDoc.data().name || user.displayName || "");
      } else {
        setUserName(user.displayName || "");
      }
    } catch (error) {
      console.error("Error cargando datos del usuario:", error);
    }
  };

  const handleLogout = () => {
    showAlert(
      "Cerrar Sesión",
      "¿Estás seguro de que quieres cerrar sesión?",
      async () => {
        try {
          await signOut(auth);
          showAlert("Sesión cerrada", "Has cerrado sesión correctamente.");
          router.replace("/");
        } catch (error) {
          console.error(error);
          showAlert("Error", "No se pudo cerrar la sesión.");
        }
      }
    );
  };

  const handleUpdateName = async () => {
    if (!user) return;

    if (!tempUserName.trim()) {
      showAlert("Error", "Por favor ingresa un nombre válido.");
      return;
    }

    setLoading(true);
    try {
      // Actualizar en Firebase Auth
      await updateProfile(user, {
        displayName: tempUserName.trim()
      });

      // Actualizar en Firestore
      await updateDoc(doc(db, "users", user.uid), {
        name: tempUserName.trim(),
        lastUpdate: new Date()
      });

      setUserName(tempUserName.trim());
      setNameModalVisible(false);
      showAlert("Éxito", "Nombre actualizado correctamente.");
    } catch (error) {
      console.error("Error actualizando nombre:", error);
      showAlert("Error", "No se pudo actualizar el nombre.");
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async () => {
    if (!user || !user.email) return;

    if (newPassword !== confirmPassword) {
      showAlert("Error", "Las contraseñas no coinciden.");
      return;
    }

    if (newPassword.length < 6) {
      showAlert("Error", "La contraseña debe tener al menos 6 caracteres.");
      return;
    }

    setLoading(true);
    try {
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, credential);

      await updatePassword(user, newPassword);

      setPasswordModalVisible(false);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      showAlert("Éxito", "Contraseña actualizada correctamente.");
    } catch (error: any) {
      console.error("Error cambiando contraseña:", error);
      if (error.code === 'auth/wrong-password') {
        showAlert("Error", "La contraseña actual es incorrecta.");
      } else if (error.code === 'auth/weak-password') {
        showAlert("Error", "La nueva contraseña es muy débil.");
      } else {
        showAlert("Error", "No se pudo cambiar la contraseña.");
      }
    } finally {
      setLoading(false);
    }
  };

  const openNameModal = () => {
    setTempUserName(userName);
    setNameModalVisible(true);
  };

  const getInitials = (name: string) => {
    return name
      ?.split(' ')
      .map(word => word[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'C';
  };

  const InfoCard = ({ title, value, icon, color = "#00796b", editable = false }: any) => (
    <View style={styles.infoCard}>
      <MaterialIcons name={icon} size={24} color={color} />
      <View style={styles.infoContent}>
        <Text style={styles.infoLabel}>{title}</Text>
        <Text style={styles.infoValue}>{value || "No especificado"}</Text>
      </View>
      {editable && (
        <TouchableOpacity onPress={openNameModal}>
          <MaterialIcons name="edit" size={20} color="#00796b" />
        </TouchableOpacity>
      )}
    </View>
  );

  const ActionButton = ({ title, icon, onPress, color = "#00796b" }: any) => (
    <TouchableOpacity style={[styles.actionButton, { borderLeftColor: color }]} onPress={onPress}>
      <MaterialIcons name={icon} size={24} color={color} />
      <Text style={[styles.actionText, { color }]}>{title}</Text>
      <MaterialIcons name="chevron-right" size={20} color={color} />
    </TouchableOpacity>
  );

  // Estadísticas específicas para camarista
  const getCamaristaStats = () => {
    // Aquí puedes conectar con datos reales después
    return {
      habitacionesLimpiezaHoy: 0,
      habitacionesCompletadas: 0,
      reportesEnviados: 0,
      ratingPromedio: "—"
    };
  };

  const stats = getCamaristaStats();

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header del Perfil */}
      <View style={styles.header}>
        <View style={styles.avatarContainer}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {getInitials(userName || user?.email || "")}
            </Text>
          </View>
          <View style={styles.avatarBadge}>
            <MaterialIcons name="cleaning-services" size={16} color="#fff" />
          </View>
        </View>

        <Text style={styles.userName}>
          {userName || "Camarista"}
        </Text>
        <TouchableOpacity style={styles.editNameButton} onPress={openNameModal}>
          <MaterialIcons name="edit" size={16} color="#00796b" />
          <Text style={styles.editNameText}>Editar nombre</Text>
        </TouchableOpacity>
        <Text style={styles.userEmail}>{user?.email}</Text>
        <Text style={styles.userRole}>🧹 Rol: Camarista</Text>
      </View>

      {/* Estadísticas de Limpieza */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>📊 Mi Actividad de Hoy</Text>
        <View style={styles.statsGrid}>
          <View style={styles.statItem}>
            <MaterialIcons name="cleaning-services" size={24} color="#00796b" />
            <Text style={styles.statNumber}>{stats.habitacionesLimpiezaHoy}</Text>
            <Text style={styles.statLabel}>En limpieza</Text>
          </View>
          <View style={styles.statItem}>
            <MaterialIcons name="check-circle" size={24} color="#4caf50" />
            <Text style={styles.statNumber}>{stats.habitacionesCompletadas}</Text>
            <Text style={styles.statLabel}>Completadas</Text>
          </View>
          <View style={styles.statItem}>
            <MaterialIcons name="assignment" size={24} color="#ff9800" />
            <Text style={styles.statNumber}>{stats.reportesEnviados}</Text>
            <Text style={styles.statLabel}>Reportes</Text>
          </View>
          <View style={styles.statItem}>
            <MaterialIcons name="star" size={24} color="#ffd600" />
            <Text style={styles.statNumber}>{stats.ratingPromedio}</Text>
            <Text style={styles.statLabel}>Calificación</Text>
          </View>
        </View>
      </View>

      {/* Información de la Cuenta */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>👤 Información de la Cuenta</Text>

        <InfoCard
          title="Nombre completo"
          value={userName}
          icon="person"
          editable={true}
        />

        <InfoCard
          title="Correo electrónico"
          value={user?.email}
          icon="email"
        />

        <InfoCard
          title="Especialidad"
          value="Limpieza"
          icon="work"
          color="#ff9800"
        />

        <InfoCard
          title="Turno actual"
          value="8:00 AM - 4:00 PM"
          icon="schedule"
          color="#2196f3"
        />

        <InfoCard
          title="Último acceso"
          value={user?.metadata?.lastSignInTime ?
            new Date(user.metadata.lastSignInTime).toLocaleString('es-MX') :
            "No disponible"
          }
          icon="access-time"
        />
      </View>

      {/* Guías Rápidas */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>📋 Guías de Limpieza</Text>

        <TouchableOpacity style={styles.guideItem}>
          <MaterialIcons name="list-alt" size={20} color="#00796b" />
          <Text style={styles.guideText}>Protocolo de limpieza estándar</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.guideItem}>
          <MaterialIcons name="sanitizer" size={20} color="#00796b" />
          <Text style={styles.guideText}>Uso de productos de limpieza</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.guideItem}>
          <MaterialIcons name="report-problem" size={20} color="#00796b" />
          <Text style={styles.guideText}>Reporte de mantenimiento</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.guideItem}>
          <MaterialIcons name="security" size={20} color="#00796b" />
          <Text style={styles.guideText}>Normas de seguridad</Text>
        </TouchableOpacity>
      </View>

      {/* Acciones de Cuenta */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>⚡ Configuración</Text>

        <ActionButton
          title="Cambiar contraseña"
          icon="lock"
          onPress={() => setPasswordModalVisible(true)}
          color="#ff9800"
        />

        <ActionButton
          title="Notificaciones"
          icon="notifications"
          onPress={() => showAlert("Notificaciones", "Configura tus preferencias de notificaciones.")}
          color="#2196f3"
        />

        <ActionButton
          title="Soporte técnico"
          icon="support"
          onPress={() => showAlert("Soporte", "Contacta al supervisor para asistencia.")}
          color="#9c27b0"
        />

        <ActionButton
          title="Política de privacidad"
          icon="privacy-tip"
          onPress={() => showAlert("Privacidad", "Tu información está protegida según las políticas del hotel.")}
          color="#607d8b"
        />
      </View>

      {/* Cerrar Sesión */}
      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
        <MaterialIcons name="logout" size={24} color="#fff" />
        <Text style={styles.logoutText}>Cerrar Sesión</Text>
      </TouchableOpacity>

      {/* Modal Editar Nombre */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={nameModalVisible}
        onRequestClose={() => setNameModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Editar Nombre</Text>

            <TextInput
              style={styles.input}
              placeholder="Ingresa tu nombre completo"
              value={tempUserName}
              onChangeText={setTempUserName}
              autoFocus={true}
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setNameModalVisible(false)}
              >
                <Text style={styles.modalButtonText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalButton, styles.confirmButton]}
                onPress={handleUpdateName}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.modalButtonText}>Guardar</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Cambiar Contraseña */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={passwordModalVisible}
        onRequestClose={() => setPasswordModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Cambiar Contraseña</Text>

            <TextInput
              style={styles.input}
              placeholder="Contraseña actual"
              secureTextEntry
              value={currentPassword}
              onChangeText={setCurrentPassword}
            />

            <TextInput
              style={styles.input}
              placeholder="Nueva contraseña"
              secureTextEntry
              value={newPassword}
              onChangeText={setNewPassword}
            />

            <TextInput
              style={styles.input}
              placeholder="Confirmar nueva contraseña"
              secureTextEntry
              value={confirmPassword}
              onChangeText={setConfirmPassword}
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setPasswordModalVisible(false)}
              >
                <Text style={styles.modalButtonText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalButton, styles.confirmButton]}
                onPress={handleChangePassword}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.modalButtonText}>Cambiar</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Hotel Palacio Cantón • Área de Camaristas
        </Text>
        <Text style={styles.footerSubtext}>
          Cuenta activa desde {user?.metadata?.creationTime ?
            new Date(user.metadata.creationTime).toLocaleDateString('es-MX') :
            "fecha no disponible"
          }
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8f9fa",
  },
  header: {
    backgroundColor: "#fff",
    padding: 30,
    alignItems: "center",
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
  avatarContainer: {
    position: "relative",
    marginBottom: 16,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "#00796b",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 4,
    borderColor: "#e0f2f1",
  },
  avatarText: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#fff",
  },
  avatarBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    backgroundColor: "#ff9800",
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: "#fff",
  },
  userName: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#004d40",
    marginBottom: 8,
  },
  editNameButton: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
    padding: 6,
    borderRadius: 6,
    backgroundColor: "#e0f2f1",
  },
  editNameText: {
    fontSize: 12,
    color: "#00796b",
    fontWeight: "500",
    marginLeft: 4,
  },
  userEmail: {
    fontSize: 16,
    color: "#666",
    marginBottom: 8,
  },
  userRole: {
    fontSize: 14,
    color: "#00796b",
    fontWeight: "600",
  },
  section: {
    backgroundColor: "#fff",
    margin: 16,
    padding: 20,
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#004d40",
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  statItem: {
    alignItems: "center",
    width: "48%",
    marginBottom: 16,
    padding: 12,
    backgroundColor: "#f8f9fa",
    borderRadius: 12,
  },
  statNumber: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#00796b",
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: "#666",
    marginTop: 4,
    textAlign: "center",
  },
  infoCard: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  infoContent: {
    flex: 1,
    marginLeft: 12,
  },
  infoLabel: {
    fontSize: 14,
    color: "#666",
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 16,
    color: "#333",
    fontWeight: "500",
  },
  guideItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  guideText: {
    fontSize: 14,
    color: "#333",
    marginLeft: 12,
    flex: 1,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    borderLeftWidth: 4,
    borderLeftColor: "#00796b",
  },
  actionText: {
    flex: 1,
    fontSize: 16,
    fontWeight: "600",
    marginLeft: 12,
  },
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#d32f2f",
    margin: 16,
    padding: 16,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  logoutText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    marginLeft: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContent: {
    backgroundColor: "#fff",
    padding: 24,
    borderRadius: 16,
    width: "100%",
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#004d40",
    marginBottom: 20,
    textAlign: "center",
  },
  input: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 16,
  },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  modalButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    marginHorizontal: 6,
    alignItems: "center",
  },
  cancelButton: {
    backgroundColor: "#757575",
  },
  confirmButton: {
    backgroundColor: "#00796b",
  },
  modalButtonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 16,
  },
  footer: {
    alignItems: "center",
    padding: 20,
    marginTop: 10,
  },
  footerText: {
    fontSize: 14,
    color: "#666",
    fontWeight: "500",
  },
  footerSubtext: {
    fontSize: 12,
    color: "#999",
    marginTop: 4,
  },
});