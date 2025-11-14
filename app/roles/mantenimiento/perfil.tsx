import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
  Image,
  Modal,
  TextInput,
  ActivityIndicator
} from "react-native";
import { signOut, updatePassword, updateProfile, EmailAuthProvider, reauthenticateWithCredential } from "firebase/auth";
import { auth, db } from "../../../firebase/config";
import { router } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import { doc, getDoc, updateDoc, collection, query, where, getDocs } from "firebase/firestore";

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

export default function PerfilMantenimientoScreen() {
  const [user, setUser] = useState(auth.currentUser);
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [passwordModalVisible, setPasswordModalVisible] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [userName, setUserName] = useState("");
  const [userRole, setUserRole] = useState("");
  const [userStats, setUserStats] = useState({
    reportesResueltos: 0,
    tareasCompletadas: 0,
    inventarioGestionado: 0,
    diasActivo: 0
  });

  useEffect(() => {
    loadUserData();
    loadUserStats();
  }, []);

  const loadUserData = async () => {
    if (!user) return;

    try {
      // Cargar datos adicionales del usuario desde Firestore
      const userDoc = await getDoc(doc(db, "users", user.uid));
      if (userDoc.exists()) {
        const data = userDoc.data();
        setUserData(data);
        setUserName(data.name || user.displayName || "");
        setUserRole(data.role || "mantenimiento");
      } else {
        setUserName(user.displayName || "");
        setUserRole("mantenimiento");
      }
    } catch (error) {
      console.error("Error cargando datos del usuario:", error);
    }
  };

  const loadUserStats = async () => {
    if (!user) return;

    try {
      // Cargar estadísticas específicas de mantenimiento
      const stats = {
        reportesResueltos: 0,
        tareasCompletadas: 0,
        inventarioGestionado: 0,
        diasActivo: 0
      };

      // Contar reportes resueltos por este técnico
      const reportesQuery = query(
        collection(db, "reportesMantenimiento"),
        where("resueltoPor", "==", user.uid)
      );
      const reportesSnapshot = await getDocs(reportesQuery);
      stats.reportesResueltos = reportesSnapshot.size;

      // Contar items en inventario gestionados
      const inventarioQuery = query(
        collection(db, "inventario_mantenimiento"),
        where("creadoPor", "==", user.uid)
      );
      const inventarioSnapshot = await getDocs(inventarioQuery);
      stats.inventarioGestionado = inventarioSnapshot.size;

      // Calcular días activo
      if (user.metadata.creationTime) {
        const creationDate = new Date(user.metadata.creationTime);
        const today = new Date();
        const diffTime = Math.abs(today.getTime() - creationDate.getTime());
        stats.diasActivo = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      }

      setUserStats(stats);
    } catch (error) {
      console.error("Error cargando estadísticas:", error);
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

  const handleUpdateProfile = async () => {
    if (!user) return;

    setLoading(true);
    try {
      // Actualizar en Firebase Auth
      await updateProfile(user, {
        displayName: userName
      });

      // Actualizar en Firestore
      await updateDoc(doc(db, "users", user.uid), {
        name: userName,
        lastUpdate: new Date(),
        role: userRole
      });

      setModalVisible(false);
      showAlert("Éxito", "Perfil actualizado correctamente.");
      loadUserData(); // Recargar datos
    } catch (error) {
      console.error("Error actualizando perfil:", error);
      showAlert("Error", "No se pudo actualizar el perfil.");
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
      // Reautenticar al usuario
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, credential);

      // Cambiar contraseña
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

  const getInitials = (name: string) => {
    return name
      ?.split(' ')
      .map(word => word[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'MT';
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case "mantenimiento": return "handyman";
      case "encargada": return "supervisor-account";
      case "gerente": return "admin-panel-settings";
      default: return "engineering";
    }
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case "mantenimiento": return "#ed6c02";
      case "encargada": return "#1976d2";
      case "gerente": return "#2e7d32";
      default: return "#666";
    }
  };

  const InfoCard = ({ title, value, icon }: any) => (
    <View style={styles.infoCard}>
      <MaterialIcons name={icon} size={24} color="#ed6c02" />
      <View style={styles.infoContent}>
        <Text style={styles.infoLabel}>{title}</Text>
        <Text style={styles.infoValue}>{value || "No especificado"}</Text>
      </View>
    </View>
  );

  const ActionButton = ({ title, icon, onPress, color = "#ed6c02" }: any) => (
    <TouchableOpacity style={[styles.actionButton, { borderLeftColor: color }]} onPress={onPress}>
      <MaterialIcons name={icon} size={24} color={color} />
      <Text style={[styles.actionText, { color }]}>{title}</Text>
      <MaterialIcons name="chevron-right" size={20} color={color} />
    </TouchableOpacity>
  );

  const StatCard = ({ title, value, subtitle, icon }: any) => (
    <View style={styles.statCard}>
      <MaterialIcons name={icon} size={28} color="#ed6c02" />
      <Text style={styles.statNumber}>{value}</Text>
      <Text style={styles.statTitle}>{title}</Text>
      <Text style={styles.statSubtitle}>{subtitle}</Text>
    </View>
  );

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header del Perfil */}
      <View style={styles.header}>
        <View style={styles.avatarContainer}>
          <View style={[styles.avatar, { backgroundColor: getRoleColor(userRole) }]}>
            <Text style={styles.avatarText}>
              {getInitials(userName || user?.email || "")}
            </Text>
          </View>
          <View style={styles.avatarBadge}>
            <MaterialIcons name={getRoleIcon(userRole)} size={16} color="#fff" />
          </View>
        </View>

        <Text style={styles.userName}>
          {userName || "Técnico de Mantenimiento"}
        </Text>
        <Text style={styles.userEmail}>{user?.email}</Text>
        <View style={[styles.roleBadge, { backgroundColor: getRoleColor(userRole) }]}>
          <MaterialIcons name={getRoleIcon(userRole)} size={16} color="#fff" />
          <Text style={styles.roleText}>
            {userRole === "mantenimiento" ? "Técnico de Mantenimiento" :
             userRole === "encargada" ? "Encargada de Mantenimiento" :
             userRole.charAt(0).toUpperCase() + userRole.slice(1)}
          </Text>
        </View>
      </View>

      {/* Estadísticas de Mantenimiento */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>🔧 Mi Desempeño</Text>
        <View style={styles.statsGrid}>
          <StatCard
            title="Reportes Resueltos"
            value={userStats.reportesResueltos}
            subtitle="Este mes"
            icon="assignment-turned-in"
          />
          <StatCard
            title="Items Gestionados"
            value={userStats.inventarioGestionado}
            subtitle="En inventario"
            icon="inventory"
          />
          <StatCard
            title="Días Activo"
            value={userStats.diasActivo}
            subtitle="En el sistema"
            icon="calendar-today"
          />
          <StatCard
            title="Eficiencia"
            value="95%"
            subtitle="Tasa de éxito"
            icon="trending-up"
          />
        </View>
      </View>

      {/* Información de la Cuenta */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>📋 Información Técnica</Text>

        <InfoCard
          title="Nombre completo"
          value={userName}
          icon="person"
        />

        <InfoCard
          title="Especialidad"
          value="Mantenimiento General"
          icon="engineering"
        />

        <InfoCard
          title="Correo electrónico"
          value={user?.email}
          icon="email"
        />

        <InfoCard
          title="ID de técnico"
          value={user?.uid?.substring(0, 8) + "..."}
          icon="fingerprint"
        />

        <InfoCard
          title="Herramientas asignadas"
          value="Kit completo"
          icon="build"
        />

        <InfoCard
          title="Última actividad"
          value={user?.metadata?.lastSignInTime ?
            new Date(user.metadata.lastSignInTime).toLocaleString('es-MX') :
            "No disponible"
          }
          icon="update"
        />
      </View>

      {/* Acciones Técnicas */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>⚡ Acciones Técnicas</Text>

        <ActionButton
          title="Editar perfil técnico"
          icon="edit"
          onPress={() => setModalVisible(true)}
        />

        <ActionButton
          title="Cambiar contraseña"
          icon="lock"
          onPress={() => setPasswordModalVisible(true)}
          color="#ff9800"
        />

        <ActionButton
          title="Protocolos de seguridad"
          icon="security"
          onPress={() => showAlert("Seguridad", "Sigue siempre los protocolos de seguridad al realizar mantenimiento.")}
          color="#2196f3"
        />

        <ActionButton
          title="Manual técnico"
          icon="menu-book"
          onPress={() => showAlert("Manual", "Consulta el manual técnico para procedimientos específicos.")}
          color="#9c27b0"
        />

        <ActionButton
          title="Reportar problema"
          icon="report-problem"
          onPress={() => showAlert("Soporte", "Reporta problemas técnicos del sistema al administrador.")}
          color="#f44336"
        />
      </View>

      {/* Contactos de Emergencia */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>🚨 Contactos de Emergencia</Text>

        <View style={styles.contactCard}>
          <MaterialIcons name="phone" size={20} color="#f44336" />
          <View style={styles.contactInfo}>
            <Text style={styles.contactName}>Emergencias Técnicas</Text>
            <Text style={styles.contactDetail}>Ext. 101 - Administración</Text>
          </View>
        </View>

        <View style={styles.contactCard}>
          <MaterialIcons name="local-hospital" size={20} color="#2196f3" />
          <View style={styles.contactInfo}>
            <Text style={styles.contactName}>Servicio Médico</Text>
            <Text style={styles.contactDetail}>Ext. 102 - Primeros Auxilios</Text>
          </View>
        </View>

        <View style={styles.contactCard}>
          <MaterialIcons name="fire-extinguisher" size={20} color="#ff9800" />
          <View style={styles.contactInfo}>
            <Text style={styles.contactName}>Emergencias Incendios</Text>
            <Text style={styles.contactDetail}>Ext. 103 - Seguridad</Text>
          </View>
        </View>
      </View>

      {/* Cerrar Sesión */}
      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
        <MaterialIcons name="logout" size={24} color="#fff" />
        <Text style={styles.logoutText}>Cerrar Sesión</Text>
      </TouchableOpacity>

      {/* Modal Editar Perfil Técnico */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Editar Perfil Técnico</Text>

            <Text style={styles.inputLabel}>Nombre completo</Text>
            <TextInput
              style={styles.input}
              placeholder="Ingresa tu nombre completo"
              value={userName}
              onChangeText={setUserName}
            />

            <Text style={styles.inputLabel}>Rol técnico</Text>
            <View style={styles.roleSelector}>
              {["mantenimiento", "encargada"].map((role) => (
                <TouchableOpacity
                  key={role}
                  style={[
                    styles.roleOption,
                    userRole === role && { backgroundColor: getRoleColor(role) }
                  ]}
                  onPress={() => setUserRole(role)}
                >
                  <MaterialIcons
                    name={getRoleIcon(role)}
                    size={20}
                    color={userRole === role ? "#fff" : "#666"}
                  />
                  <Text style={[
                    styles.roleOptionText,
                    userRole === role && styles.roleOptionTextSelected
                  ]}>
                    {role === "mantenimiento" ? "Técnico" : "Encargada"}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.modalButtonText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalButton, styles.confirmButton]}
                onPress={handleUpdateProfile}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.modalButtonText}>Guardar Cambios</Text>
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

            <Text style={styles.inputLabel}>Contraseña actual</Text>
            <TextInput
              style={styles.input}
              placeholder="Ingresa tu contraseña actual"
              secureTextEntry
              value={currentPassword}
              onChangeText={setCurrentPassword}
            />

            <Text style={styles.inputLabel}>Nueva contraseña</Text>
            <TextInput
              style={styles.input}
              placeholder="Mínimo 6 caracteres"
              secureTextEntry
              value={newPassword}
              onChangeText={setNewPassword}
            />

            <Text style={styles.inputLabel}>Confirmar nueva contraseña</Text>
            <TextInput
              style={styles.input}
              placeholder="Repite la nueva contraseña"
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
                  <Text style={styles.modalButtonText}>Cambiar Contraseña</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Departamento de Mantenimiento • v1.0.0
        </Text>
        <Text style={styles.footerSubtext}>
          Técnico desde {user?.metadata?.creationTime ?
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
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 4,
    borderColor: "#ffe0b2",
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
    color: "#5d4037",
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 16,
    color: "#666",
    marginBottom: 12,
  },
  roleBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  roleText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "bold",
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
    color: "#5d4037",
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  statCard: {
    width: "48%",
    backgroundColor: "#fff8e1",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#ffe0b2",
  },
  statNumber: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#ed6c02",
    marginVertical: 8,
  },
  statTitle: {
    fontSize: 12,
    fontWeight: "600",
    color: "#5d4037",
    textAlign: "center",
  },
  statSubtitle: {
    fontSize: 10,
    color: "#8d6e63",
    textAlign: "center",
    marginTop: 2,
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
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    borderLeftWidth: 4,
  },
  actionText: {
    flex: 1,
    fontSize: 16,
    fontWeight: "600",
    marginLeft: 12,
  },
  contactCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    backgroundColor: "#f5f5f5",
    borderRadius: 8,
    marginBottom: 8,
  },
  contactInfo: {
    flex: 1,
    marginLeft: 12,
  },
  contactName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
    marginBottom: 2,
  },
  contactDetail: {
    fontSize: 12,
    color: "#666",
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
    color: "#ed6c02",
    marginBottom: 20,
    textAlign: "center",
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#5d4037",
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 16,
  },
  roleSelector: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 20,
  },
  roleOption: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#ddd",
    gap: 8,
  },
  roleOptionText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#666",
  },
  roleOptionTextSelected: {
    color: "#fff",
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
    backgroundColor: "#ed6c02",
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