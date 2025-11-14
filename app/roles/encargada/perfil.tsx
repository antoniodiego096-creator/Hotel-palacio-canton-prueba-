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
import { doc, getDoc, updateDoc, collection, query, where, getDocs, orderBy, limit } from "firebase/firestore";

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

export default function PerfilEncargadaScreen() {
  const [user, setUser] = useState(auth.currentUser);
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [passwordModalVisible, setPasswordModalVisible] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [userName, setUserName] = useState("");
  const [userRole, setUserRole] = useState("encargada");
  const [userStats, setUserStats] = useState({
    totalHabitaciones: 0,
    habitacionesOcupadas: 0,
    checkInsHoy: 0,
    reportesPendientes: 0,
    personalActivo: 0,
    ingresosHoy: 0
  });
  const [recentActivity, setRecentActivity] = useState<any[]>([]);

  useEffect(() => {
    loadUserData();
    loadUserStats();
    loadRecentActivity();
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
        setUserRole(data.role || "encargada");
      } else {
        setUserName(user.displayName || "Encargada");
        setUserRole("encargada");
      }
    } catch (error) {
      console.error("Error cargando datos del usuario:", error);
    }
  };

  const loadUserStats = async () => {
    if (!user) return;

    try {
      const stats = {
        totalHabitaciones: 0,
        habitacionesOcupadas: 0,
        checkInsHoy: 0,
        reportesPendientes: 0,
        personalActivo: 0,
        ingresosHoy: 0
      };

      // Estadísticas de habitaciones
      const habitacionesSnapshot = await getDocs(collection(db, "rooms"));
      stats.totalHabitaciones = habitacionesSnapshot.size;
      stats.habitacionesOcupadas = habitacionesSnapshot.docs.filter(
        doc => doc.data().status === "ocupado"
      ).length;

      // Check-ins de hoy
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const reservasQuery = query(
        collection(db, "reservas"),
        where("checkInDate", ">=", today)
      );
      const reservasSnapshot = await getDocs(reservasQuery);
      stats.checkInsHoy = reservasSnapshot.size;

      // Reportes pendientes
      const reportesQuery = query(
        collection(db, "reportesMantenimiento"),
        where("estado", "==", "pendiente")
      );
      const reportesSnapshot = await getDocs(reportesQuery);
      stats.reportesPendientes = reportesSnapshot.size;

      // Personal activo (usuarios conectados hoy)
      const usersQuery = query(
        collection(db, "users"),
        where("lastLogin", ">=", today)
      );
      const usersSnapshot = await getDocs(usersQuery);
      stats.personalActivo = usersSnapshot.size;

      // Ingresos estimados (ejemplo)
      stats.ingresosHoy = stats.habitacionesOcupadas * 1500; // Precio promedio

      setUserStats(stats);
    } catch (error) {
      console.error("Error cargando estadísticas:", error);
    }
  };

  const loadRecentActivity = async () => {
    try {
      // Cargar actividad reciente de diferentes colecciones
      const activities = [];

      // Últimos check-ins
      const reservasQuery = query(
        collection(db, "reservas"),
        orderBy("checkInDate", "desc"),
        limit(5)
      );
      const reservasSnapshot = await getDocs(reservasQuery);
      reservasSnapshot.docs.forEach(doc => {
        activities.push({
          type: "checkin",
          message: `Check-in Hab. ${doc.data().roomNumber}`,
          time: doc.data().checkInDate?.toDate(),
          icon: "person-add"
        });
      });

      // Últimos reportes
      const reportesQuery = query(
        collection(db, "reportesMantenimiento"),
        orderBy("fechaCreacion", "desc"),
        limit(5)
      );
      const reportesSnapshot = await getDocs(reportesQuery);
      reportesSnapshot.docs.forEach(doc => {
        activities.push({
          type: "reporte",
          message: `Reporte Hab. ${doc.data().habitacion}`,
          time: doc.data().fechaCreacion?.toDate(),
          icon: "report-problem"
        });
      });

      // Ordenar por fecha y limitar
      activities.sort((a, b) => b.time - a.time);
      setRecentActivity(activities.slice(0, 8));
    } catch (error) {
      console.error("Error cargando actividad reciente:", error);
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
        role: userRole,
        lastUpdate: new Date()
      });

      setModalVisible(false);
      showAlert("Éxito", "Perfil actualizado correctamente.");
      loadUserData();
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
      .slice(0, 2) || 'EC';
  };

  const getRoleColor = () => {
    return "#7b1fa2"; // Color púrpura para encargada
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN'
    }).format(amount);
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('es-MX', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const StatCard = ({ title, value, subtitle, icon, trend }: any) => (
    <View style={styles.statCard}>
      <View style={styles.statHeader}>
        <MaterialIcons name={icon} size={24} color={getRoleColor()} />
        {trend && (
          <Text style={[styles.trend, { color: trend > 0 ? "#4caf50" : "#f44336" }]}>
            {trend > 0 ? "↗" : "↘"}
          </Text>
        )}
      </View>
      <Text style={styles.statNumber}>{value}</Text>
      <Text style={styles.statTitle}>{title}</Text>
      <Text style={styles.statSubtitle}>{subtitle}</Text>
    </View>
  );

  const ActionButton = ({ title, icon, onPress, color = getRoleColor() }: any) => (
    <TouchableOpacity style={[styles.actionButton, { borderLeftColor: color }]} onPress={onPress}>
      <MaterialIcons name={icon} size={24} color={color} />
      <Text style={[styles.actionText, { color }]}>{title}</Text>
      <MaterialIcons name="chevron-right" size={20} color={color} />
    </TouchableOpacity>
  );

  const ActivityItem = ({ activity }: any) => (
    <View style={styles.activityItem}>
      <MaterialIcons name={activity.icon} size={20} color="#666" />
      <View style={styles.activityContent}>
        <Text style={styles.activityMessage}>{activity.message}</Text>
        <Text style={styles.activityTime}>
          {activity.time ? formatTime(activity.time) : "Reciente"}
        </Text>
      </View>
    </View>
  );

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header del Perfil */}
      <View style={styles.header}>
        <View style={styles.avatarContainer}>
          <View style={[styles.avatar, { backgroundColor: getRoleColor() }]}>
            <Text style={styles.avatarText}>
              {getInitials(userName)}
            </Text>
          </View>
          <View style={styles.avatarBadge}>
            <MaterialIcons name="supervisor-account" size={16} color="#fff" />
          </View>
        </View>

        <Text style={styles.userName}>
          {userName || "Encargada del Hotel"}
        </Text>
        <Text style={styles.userEmail}>{user?.email}</Text>
        <View style={[styles.roleBadge, { backgroundColor: getRoleColor() }]}>
          <MaterialIcons name="supervisor-account" size={16} color="#fff" />
          <Text style={styles.roleText}>👑 Encargada General</Text>
        </View>
      </View>

      {/* Dashboard de Gestión */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>📊 Dashboard de Gestión</Text>
        <View style={styles.statsGrid}>
          <StatCard
            title="Ocupación"
            value={`${userStats.habitacionesOcupadas}/${userStats.totalHabitaciones}`}
            subtitle="Habitaciones"
            icon="hotel"
            trend={userStats.habitacionesOcupadas}
          />
          <StatCard
            title="Check-ins Hoy"
            value={userStats.checkInsHoy}
            subtitle="Nuevos huéspedes"
            icon="person-add"
          />
          <StatCard
            title="Reportes"
            value={userStats.reportesPendientes}
            subtitle="Pendientes"
            icon="assignment"
          />
          <StatCard
            title="Ingresos"
            value={formatCurrency(userStats.ingresosHoy)}
            subtitle="Estimados hoy"
            icon="attach-money"
          />
        </View>
      </View>

      {/* Información de la Cuenta */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>👤 Información de la Encargada</Text>

        <View style={styles.infoCard}>
          <MaterialIcons name="person" size={24} color={getRoleColor()} />
          <View style={styles.infoContent}>
            <Text style={styles.infoLabel}>Nombre completo</Text>
            <Text style={styles.infoValue}>{userName}</Text>
          </View>
        </View>

        <View style={styles.infoCard}>
          <MaterialIcons name="email" size={24} color={getRoleColor()} />
          <View style={styles.infoContent}>
            <Text style={styles.infoLabel}>Correo electrónico</Text>
            <Text style={styles.infoValue}>{user?.email}</Text>
          </View>
        </View>

        <View style={styles.infoCard}>
          <MaterialIcons name="security" size={24} color={getRoleColor()} />
          <View style={styles.infoContent}>
            <Text style={styles.infoLabel}>Nivel de acceso</Text>
            <Text style={styles.infoValue}>Acceso completo al sistema</Text>
          </View>
        </View>

        <View style={styles.infoCard}>
          <MaterialIcons name="groups" size={24} color={getRoleColor()} />
          <View style={styles.infoContent}>
            <Text style={styles.infoLabel}>Personal a cargo</Text>
            <Text style={styles.infoValue}>{userStats.personalActivo} activos</Text>
          </View>
        </View>
      </View>

      {/* Actividad Reciente */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>📈 Actividad Reciente</Text>
        {recentActivity.length === 0 ? (
          <Text style={styles.noActivity}>No hay actividad reciente</Text>
        ) : (
          recentActivity.map((activity, index) => (
            <ActivityItem key={index} activity={activity} />
          ))
        )}
      </View>

      {/* Acciones de Gestión */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>⚡ Acciones de Gestión</Text>

        <ActionButton
          title="Editar perfil de encargada"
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
          title="Reportes de gestión"
          icon="assessment"
          onPress={() => showAlert("Reportes", "Acceso a reportes detallados de gestión.")}
          color="#2196f3"
        />

        <ActionButton
          title="Control de personal"
          icon="supervised-user-circle"
          onPress={() => showAlert("Personal", "Gestión y supervisión del equipo de trabajo.")}
          color="#9c27b0"
        />

        <ActionButton
          title="Configuración del hotel"
          icon="settings"
          onPress={() => showAlert("Configuración", "Ajustes generales del sistema hotelero.")}
          color="#607d8b"
        />
      </View>

      {/* Información del Hotel */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>🏨 Información del Hotel</Text>

        <View style={styles.hotelInfo}>
          <MaterialIcons name="business" size={20} color={getRoleColor()} />
          <Text style={styles.hotelText}>Hotel Palacio Cantón</Text>
        </View>

        <View style={styles.hotelInfo}>
          <MaterialIcons name="location-on" size={20} color={getRoleColor()} />
          <Text style={styles.hotelText}>Centro Histórico, Mérida Yucatán</Text>
        </View>

        <View style={styles.hotelInfo}>
          <MaterialIcons name="phone" size={20} color={getRoleColor()} />
          <Text style={styles.hotelText}>+52 999 123 4567</Text>
        </View>

        <View style={styles.hotelInfo}>
          <MaterialIcons name="star" size={20} color={getRoleColor()} />
          <Text style={styles.hotelText}>⭐ 4.5/5 - 128 Reseñas</Text>
        </View>
      </View>

      {/* Cerrar Sesión */}
      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
        <MaterialIcons name="logout" size={24} color="#fff" />
        <Text style={styles.logoutText}>Cerrar Sesión</Text>
      </TouchableOpacity>

      {/* Modal Editar Perfil */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Editar Perfil de Encargada</Text>

            <Text style={styles.inputLabel}>Nombre completo</Text>
            <TextInput
              style={styles.input}
              placeholder="Ingresa tu nombre completo"
              value={userName}
              onChangeText={setUserName}
            />

            <Text style={styles.inputLabel}>Rol de gestión</Text>
            <View style={styles.roleInfo}>
              <MaterialIcons name="supervisor-account" size={20} color={getRoleColor()} />
              <Text style={styles.roleDescription}>
                Encargada General - Acceso completo al sistema
              </Text>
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
          Encargada General • Hotel Palacio Cantón • v1.0.0
        </Text>
        <Text style={styles.footerSubtext}>
          Gestión desde {user?.metadata?.creationTime ?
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
    borderColor: "#e1bee7",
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
    color: "#4a148c",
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
    paddingHorizontal: 16,
    paddingVertical: 8,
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
    color: "#4a148c",
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  statCard: {
    width: "48%",
    backgroundColor: "#f3e5f5",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e1bee7",
  },
  statHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  trend: {
    fontSize: 16,
    fontWeight: "bold",
  },
  statNumber: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#7b1fa2",
    marginBottom: 4,
  },
  statTitle: {
    fontSize: 12,
    fontWeight: "600",
    color: "#4a148c",
    marginBottom: 2,
  },
  statSubtitle: {
    fontSize: 10,
    color: "#7e57c2",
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
  activityItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#f5f5f5",
  },
  activityContent: {
    flex: 1,
    marginLeft: 12,
  },
  activityMessage: {
    fontSize: 14,
    color: "#333",
    marginBottom: 2,
  },
  activityTime: {
    fontSize: 12,
    color: "#666",
  },
  noActivity: {
    textAlign: "center",
    color: "#999",
    fontStyle: "italic",
    padding: 20,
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
  hotelInfo: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
  },
  hotelText: {
    fontSize: 14,
    color: "#333",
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
    color: "#7b1fa2",
    marginBottom: 20,
    textAlign: "center",
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#4a148c",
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
  roleInfo: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f3e5f5",
    padding: 12,
    borderRadius: 8,
    marginBottom: 20,
    gap: 8,
  },
  roleDescription: {
    fontSize: 14,
    color: "#7b1fa2",
    fontWeight: "500",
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
    backgroundColor: "#7b1fa2",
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