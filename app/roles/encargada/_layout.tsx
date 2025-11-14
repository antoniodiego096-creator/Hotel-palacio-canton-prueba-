import { Tabs } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";

export default function Layout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#00796b",
        tabBarInactiveTintColor: "#777",
        tabBarStyle: {
          backgroundColor: "#fff",
          borderTopWidth: 0.5,
          borderTopColor: "#ccc",
          paddingBottom: 4,
          height: 60,
        },
      }}
    >

      {/* 🏠 Inicio */}
      <Tabs.Screen
        name="index"
        options={{
          title: "Inicio",
          tabBarIcon: ({ color, size }) => (
            <MaterialIcons name="home" size={size} color={color} />
          ),
        }}
      />

      {/* 🏨 Habitaciones */}
      <Tabs.Screen
        name="habitaciones"
        options={{
          title: "Habitaciones",
          tabBarIcon: ({ color, size }) => (
            <MaterialIcons name="hotel" size={size} color={color} />
          ),
        }}
      />

      {/* 📦 Inventario General */}
      <Tabs.Screen
        name="inventariogene"
        options={{
          title: "Inventario",
          tabBarIcon: ({ color, size }) => (
            <MaterialIcons name="inventory" size={size} color={color} />
          ),
        }}
      />

      {/* 👤 Perfil */}
      <Tabs.Screen
        name="perfil"
        options={{
          title: "Perfil",
          tabBarIcon: ({ color, size }) => (
            <MaterialIcons name="person" size={size} color={color} />
          ),
        }}
      />

    </Tabs>
  );
}
