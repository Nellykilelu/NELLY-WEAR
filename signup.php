
<?php
error_reporting(E_ALL);
ini_set('display_errors', 1);

require_once "db.php";

$message = "";

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    header("Location: signup.html");
    exit;
}

$fullname = trim($_POST["fullname"] ?? "");
$email = trim($_POST["email"] ?? "");
$password = $_POST["password"] ?? "";
$confirmPassword = $_POST["confirmPassword"] ?? "";

try {

    // Check required fields
    if ($fullname === "" || $email === "" ||
        $password === "" || $confirmPassword === "") {

        $message = "Please fill in all required fields.";

    } elseif (!filter_var($email, FILTER_VALIDATE_EMAIL)) {

        $message = "Please enter a valid email address.";

    } elseif ($password !== $confirmPassword) {

        $message = "Your passwords do not match.";

    } elseif (strlen($password) < 8) {

        $message = "Password must contain at least 8 characters.";

    } else {

        // Check whether the email already exists
        $check = $conn->prepare(
            "SELECT id FROM customers WHERE email = ?"
        );

        $check->bind_param("s", $email);
        $check->execute();
        $check->store_result();

        if ($check->num_rows > 0) {

            $message = "This email already has an account.";

        } else {

            // Securely hash the password
            $hashedPassword = password_hash(
                $password,
                PASSWORD_DEFAULT
            );

            // Save the new customer
            $stmt = $conn->prepare(
                "INSERT INTO customers (full_name, email, password)
                 VALUES (?, ?, ?)"
            );

            $stmt->bind_param(
                "sss",
                $fullname,
                $email,
                $hashedPassword
            );

            if ($stmt->execute()) {

                $stmt->close();
                $check->close();

                // Redirect to login after successful registration
                header("Location: login.html?registered=success");
                exit;

            } else {

                $message = "Registration failed. Please try again.";
            }

            $stmt->close();
        }

        $check->close();
    }

} catch (Throwable $e) {

    $message = "A registration error occurred: " . $e->getMessage();
}
?>

<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Registration Status | Nelly Wear</title>

    <style>
        body {
            font-family: Arial, sans-serif;
            background: #faf8f4;
            display: flex;
            justify-content: center;
            align-items: center;
            min-height: 100vh;
            margin: 0;
        }

        .message-box {
            background: white;
            padding: 35px;
            width: 90%;
            max-width: 450px;
            text-align: center;
            border-radius: 12px;
            box-shadow: 0 4px 20px rgba(0,0,0,0.08);
        }

        h2 {
            color: #171717;
        }

        p {
            color: #555;
            line-height: 1.6;
        }

        a {
            display: inline-block;
            background: #171717;
            color: white;
            padding: 13px 25px;
            text-decoration: none;
            border-radius: 5px;
            margin-top: 15px;
        }

        a:hover {
            background: #9b7540;
        }
    </style>
</head>

<body>

    <div class="message-box">
        <h2>Registration Status</h2>

        <p>
            <?php echo htmlspecialchars($message); ?>
        </p>

        <a href="signup.html">Back to Sign Up</a>
    </div>

</body>
</html>
