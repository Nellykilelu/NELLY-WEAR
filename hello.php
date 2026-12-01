<?php
echo "TEST STARTED<br>";

if (extension_loaded('mysqli')) {
    echo "MYSQLI IS ENABLED!";
} else {
    echo "MYSQLI IS NOT ENABLED!";
}
?>