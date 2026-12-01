
<?php
session_start();

require_once "db.php";

// Only accept login form submissions
if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    header("Location: login.html");
    exit;
}

// Get login details
$email = trim($_POST["email"] ?? "");
$password = $_POST["password"] ?? "";

// Check that both fields are filled
if ($email === "" || $password === "") {
    die("Please enter your email and password.
    <a href='login.html'>Try Again</a>");
}

// Find customer using email
$stmt = $conn->prepare(
    "SELECT id, full_name, email, password
     FROM customers
     WHERE email = ?"
);

$stmt->bind_param("s", $email);
$stmt->execute();

$result = $stmt->get_result();
$customer = $result->fetch_assoc();

// Verify password
if ($customer && password_verify($password, $customer["password"])) {

    // Create customer session
    session_regenerate_id(true);

    $_SESSION["customer_id"] = $customer["id"];
    $_SESSION["customer_name"] = $customer["full_name"];
    $_SESSION["customer_email"] = $customer["email"];

    $stmt->close();
    $conn->close();

    // Redirect to Nelly Wear homepage
    header("Location: index.php");
    exit;

} else {

    $stmt->close();
    $conn->close();

    echo "<h2>Login Failed</h2>";
    echo "<p>Incorrect email or password.</p>";
    echo "<a href='login.html'>Try Again</a>";
}
?>
